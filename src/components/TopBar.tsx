import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useSmartBack } from '@/hooks/useSmartBack';
import { cx } from './ui';

export function TopBar({
  title,
  subtitle,
  backTo,
  right,
  border = true,
  children,
}: {
  title?: ReactNode;
  subtitle?: string;
  /** 传 undefined 表示不显示返回按钮；传字符串表示无历史时的兜底一级页面 */
  backTo?: string;
  right?: ReactNode;
  border?: boolean;
  children?: ReactNode;
}) {
  const goBack = useSmartBack(backTo ?? '/');
  const showBack = Boolean(backTo);

  return (
    <header
      className={cx(
        'sticky-header',
        !border && 'border-b-transparent',
      )}
      style={{ paddingTop: 'var(--safe-top)' }}
    >
      <div className="mx-auto flex h-[52px] w-full max-w-[var(--page-max)] items-center gap-1 px-2">
        {showBack && (
          <button
            type="button"
            onClick={goBack}
            aria-label="返回"
            className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-ink-700)] active:bg-[#eef1f6]"
          >
            <ChevronLeft size={24} strokeWidth={2} />
          </button>
        )}
        <div className={cx('min-w-0 flex-1', !showBack && 'pl-2')}>
          {title && <h1 className="truncate text-[16.5px] font-semibold leading-6 text-[var(--color-ink-900)]">{title}</h1>}
          {subtitle && <p className="truncate text-[12px] leading-4 text-[var(--color-ink-500)]">{subtitle}</p>}
        </div>
        {right && <div className="flex shrink-0 items-center gap-1 pr-1">{right}</div>}
      </div>
      {children}
    </header>
  );
}

/** 页面内的小节标题 + 右侧操作 */
export function SectionHead({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mt-5 mb-2 flex items-end justify-between px-1 first:mt-0">
      <h2 className="text-[13px] font-semibold tracking-[0.03em] text-[var(--color-ink-500)]">{title}</h2>
      {action}
    </div>
  );
}
