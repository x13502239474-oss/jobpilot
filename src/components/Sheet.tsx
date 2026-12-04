import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useUI } from '@/stores/ui';
import { cx } from './ui';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  desc?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** 全屏（复杂表单） */
  full?: boolean;
}

/**
 * 底部弹层（手机）/ 居中弹窗（桌面）
 * - 自动登记到全局弹层栈，浏览器返回时优先关闭弹层（见 RootLayout 的 useBlocker）
 * - 面板自身可滚动，关闭按钮始终在可视区域内
 * - 适配 safe-area-inset-bottom
 */
export function Sheet({ open, onClose, title, desc, children, footer, full }: SheetProps) {
  const register = useUI((s) => s.openSheet);
  const unregister = useUI((s) => s.closeSheet);
  const stack = useUI((s) => s.sheetStack);
  const panelRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(`sheet-${Math.random().toString(36).slice(2)}`);
  // 用 ref 持有 onClose，避免父组件内联函数导致 effect 反复执行（会引发无限更新）
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const registeredRef = useRef(false);
  const seenRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    register(idRef.current);
    registeredRef.current = true;
    const prevOverflow = document.body.style.overflow;
    const prevPadding = document.body.style.paddingRight;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      unregister(idRef.current);
      registeredRef.current = false;
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPadding;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, register, unregister]);

  // 全局返回拦截会调用 closeTop()：被移出栈的弹层必须真正关闭。
  // seenRef 用于区分「刚打开、尚未入栈」与「曾经在栈中、已被移除」。
  useEffect(() => {
    if (!open) {
      seenRef.current = false;
      return;
    }
    if (stack.includes(idRef.current)) {
      seenRef.current = true;
      return;
    }
    if (seenRef.current) onCloseRef.current();
  }, [stack, open]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="关闭"
        className="absolute inset-0 bg-[rgba(13,21,38,0.42)] animate-fade"
        onClick={onClose}
      />
      <div
        className={cx(
          'absolute left-0 right-0 bottom-0 lg:inset-0 lg:flex lg:items-center lg:justify-center lg:p-6',
        )}
      >
        <div
          ref={panelRef}
          className={cx(
            'sheet-panel animate-sheet relative mx-auto flex w-full flex-col overflow-hidden bg-white shadow-[0_-8px_40px_rgba(13,21,38,0.16)]',
            'rounded-t-[16px] lg:rounded-[14px] lg:shadow-[0_20px_60px_rgba(13,21,38,0.24)]',
            full ? 'h-[calc(100dvh-var(--safe-top))] lg:h-auto lg:max-h-[86vh]' : 'max-h-[88dvh]',
            full ? 'lg:w-[760px]' : 'lg:w-[520px]',
          )}
        >
          <div className="flex items-start gap-3 border-b border-[var(--color-line)] px-4 py-3">
            <div className="min-w-0 flex-1">
              {title && <h2 className="text-[16px] font-semibold leading-6 truncate">{title}</h2>}
              {desc && <p className="mt-0.5 text-[12.5px] text-[var(--color-ink-500)] leading-snug">{desc}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭"
              className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-ink-500)] hover:bg-[#f1f4f8]"
            >
              <X size={20} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5">{children}</div>
          {footer && <div className="border-t border-[var(--color-line)] px-4 py-3">{footer}</div>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  title,
  desc,
  confirmText = '确定',
  cancelText = '取消',
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  desc?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Sheet
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <div className="flex gap-2">
          <button type="button" className="btn btn-secondary flex-1" onClick={onCancel}>
            {cancelText}
          </button>
          <button
            type="button"
            className={cx('btn flex-1', danger ? 'bg-[var(--color-danger-600)] text-white' : 'btn-primary')}
            onClick={onConfirm}
          >
            {confirmText}
          </button>
        </div>
      }
    >
      {desc && <p className="text-[14px] text-[var(--color-ink-700)] leading-relaxed whitespace-pre-line">{desc}</p>}
    </Sheet>
  );
}
