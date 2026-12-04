import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { useUI } from '@/stores/ui';
import { cx } from './ui';

export function ToastHost() {
  const toasts = useUI((s) => s.toasts);
  if (!toasts.length) return null;
  return createPortal(
    <div
      className="fixed left-0 right-0 z-[60] flex flex-col items-center gap-2 px-4 pointer-events-none lg:bottom-6"
      style={{ bottom: 'calc(var(--tabbar-h) + var(--safe-bottom) + 76px)' }}
      role="status"
      aria-live="polite"
    >
      {[...toasts].reverse().map((t) => (
        <div
          key={t.id}
          className={cx(
            'animate-fade flex max-w-[520px] items-start gap-2 rounded-[10px] border px-3 py-2 text-[13.5px] shadow-[0_6px_20px_rgba(13,21,38,0.12)]',
            t.tone === 'error'
              ? 'border-[#f3d2d2] bg-[#fdf3f3] text-[var(--color-danger-600)]'
              : t.tone === 'ok'
                ? 'border-[#cdeade] bg-[#f0faf5] text-[var(--color-ok-600)]'
                : 'border-[var(--color-line)] bg-white text-[var(--color-ink-900)]',
          )}
        >
          {t.tone === 'error' ? (
            <AlertCircle size={16} className="mt-[1px] shrink-0" />
          ) : t.tone === 'ok' ? (
            <CheckCircle2 size={16} className="mt-[1px] shrink-0" />
          ) : (
            <Info size={16} className="mt-[1px] shrink-0" />
          )}
          <span className="leading-snug">{t.text}</span>
        </div>
      ))}
    </div>,
    document.body,
  );
}
