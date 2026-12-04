import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, Plus, X } from 'lucide-react';

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

/* ------------------------------- 表单字段 ------------------------------- */

export function Field({
  label,
  hint,
  required,
  error,
  children,
  htmlFor,
}: {
  label?: string;
  hint?: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="mb-3.5">
      {label && (
        <label className="field-label" htmlFor={htmlFor}>
          {label}
          {required && <span className="text-[var(--color-danger-600)] ml-0.5">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1 text-xs text-[var(--color-danger-600)]">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-[var(--color-ink-500)]">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  inputMode,
  autoComplete,
  maxLength,
  disabled,
  onBlur,
  name,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  inputMode?: 'text' | 'tel' | 'email' | 'numeric' | 'url' | 'search';
  autoComplete?: string;
  maxLength?: number;
  disabled?: boolean;
  onBlur?: () => void;
  name?: string;
}) {
  return (
    <input
      className="input"
      type={type}
      name={name}
      value={value}
      placeholder={placeholder}
      inputMode={inputMode}
      autoComplete={autoComplete}
      maxLength={maxLength}
      disabled={disabled}
      onBlur={onBlur}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function TextArea({
  value,
  onChange,
  placeholder,
  rows = 4,
  maxLength,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
}) {
  return (
    <textarea
      className="input"
      rows={rows}
      value={value}
      placeholder={placeholder}
      maxLength={maxLength}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function Select({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className="relative">
      <select
        id={id}
        className="input appearance-none pr-9"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={16}
        className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--color-ink-400)]"
      />
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = 'md',
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  size?: 'sm' | 'md';
}) {
  return (
    <div className="inline-flex w-full rounded-[10px] bg-[#eef1f6] p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 rounded-[8px] font-medium transition-colors',
            size === 'sm' ? 'text-[13px] py-1.5' : 'text-[14px] py-2',
            value === o.value ? 'bg-white text-[var(--color-ink-900)] shadow-[0_1px_2px_rgba(15,23,42,0.08)]' : 'text-[var(--color-ink-500)]',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative h-[28px] w-[48px] shrink-0 rounded-full transition-colors',
        checked ? 'bg-[var(--color-brand-600)]' : 'bg-[#cfd6e0]',
      )}
    >
      <span
        className={cx(
          'absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow transition-all',
          checked ? 'left-[23px]' : 'left-[3px]',
        )}
      />
    </button>
  );
}

/* ------------------------------- 标签输入 ------------------------------- */

export function ChipInput({
  value,
  onChange,
  placeholder = '输入后回车添加',
  suggestions,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
}) {
  const [text, setText] = useState('');
  const add = (raw: string) => {
    const items = raw
      .split(/[,，、;；\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!items.length) return;
    const next = Array.from(new Set([...value, ...items]));
    onChange(next);
    setText('');
  };
  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {value.map((s) => (
          <span key={s} className="chip">
            {s}
            <button type="button" aria-label={`删除 ${s}`} onClick={() => onChange(value.filter((x) => x !== s))}>
              <X size={12} />
            </button>
          </span>
        ))}
        {!value.length && <span className="text-xs text-[var(--color-ink-400)]">暂无</span>}
      </div>
      <div className="flex gap-2">
        <input
          className="input"
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
              e.preventDefault();
              add(text);
            }
            if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={() => text && add(text)}
        />
        <button type="button" className="btn btn-secondary px-3" aria-label="添加" onClick={() => add(text)}>
          <Plus size={16} />
        </button>
      </div>
      {suggestions && suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions
            .filter((s) => !value.includes(s))
            .slice(0, 12)
            .map((s) => (
              <button key={s} type="button" className="chip hover:bg-[#e6ebf3]" onClick={() => add(s)}>
                + {s}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------- 展示组件 ------------------------------- */

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'brand' | 'ok' | 'warn' | 'danger';
}) {
  const map = {
    neutral: 'bg-[#f1f4f8] text-[var(--color-ink-700)] border-transparent',
    brand: 'bg-[var(--color-brand-50)] text-[var(--color-brand-700)] border-[var(--color-brand-100)]',
    ok: 'bg-[var(--color-ok-50)] text-[var(--color-ok-600)] border-[#cdeade]',
    warn: 'bg-[var(--color-warn-50)] text-[var(--color-warn-600)] border-[#f3e0c2]',
    danger: 'bg-[var(--color-danger-50)] text-[var(--color-danger-600)] border-[#f3d2d2]',
  } as const;
  return <span className={cx('pill border', map[tone])}>{children}</span>;
}

export function EmptyState({
  icon,
  title,
  desc,
  action,
}: {
  icon?: ReactNode;
  title: string;
  desc?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-9">
      {icon && <div className="mb-3 text-[var(--color-ink-400)]">{icon}</div>}
      <p className="text-[15px] font-medium text-[var(--color-ink-900)]">{title}</p>
      {desc && <p className="mt-1 text-[13px] text-[var(--color-ink-500)] max-w-[280px] leading-relaxed">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <span
      className="inline-block animate-spin rounded-full border-2 border-current border-t-transparent align-[-2px]"
      style={{ width: size, height: size }}
      aria-hidden
    />
  );
}

export function ProgressBar({ value, tone = 'brand' }: { value: number; tone?: 'brand' | 'ok' | 'warn' | 'danger' }) {
  const color = {
    brand: 'var(--color-brand-600)',
    ok: 'var(--color-ok-600)',
    warn: 'var(--color-warn-600)',
    danger: 'var(--color-danger-600)',
  }[tone];
  return (
    <div className="h-1.5 w-full rounded-full bg-[#eef1f6] overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}

export function ScoreDot({ score }: { score: number }) {
  const tone = score >= 80 ? 'ok' : score >= 60 ? 'brand' : score >= 45 ? 'warn' : 'danger';
  return (
    <Badge tone={tone}>
      <span className="tnum font-semibold">{score}</span>
      <span className="opacity-70">分</span>
    </Badge>
  );
}

export function Row({
  title,
  subtitle,
  right,
  onClick,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp className={cx('row-tap', className)} onClick={onClick} type={onClick ? 'button' : undefined}>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] leading-snug text-[var(--color-ink-900)] truncate">{title}</div>
        {subtitle && <div className="mt-0.5 text-[12.5px] text-[var(--color-ink-500)] truncate">{subtitle}</div>}
      </div>
      {right}
    </Comp>
  );
}
