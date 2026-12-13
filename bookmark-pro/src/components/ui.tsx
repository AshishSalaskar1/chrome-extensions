import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: 'md' | 'lg';
  tone?: 'default' | 'danger' | 'brand';
  active?: boolean;
}

/** Icon-only button with a 36px (md) / 40px (lg) hit target. Always has an accessible name and tooltip. */
export function IconButton({ label, size = 'md', tone = 'default', active, className = '', children, ...rest }: IconButtonProps) {
  const dim = size === 'lg' ? 'h-10 w-10' : 'h-9 w-9';
  const hue = tone === 'danger' ? 'hover:bg-sunken hover:text-danger' : tone === 'brand' ? 'text-brand hover:bg-brand-soft' : 'text-muted hover:bg-sunken hover:text-ink';
  return (
    <button
      title={label}
      aria-label={label}
      className={`${dim} ${hue} ${active ? 'bg-brand-soft text-brand' : ''} inline-flex shrink-0 items-center justify-center rounded-lg transition-[background-color,color,transform] duration-150 active:scale-95 ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

interface MenuProps {
  trigger: (open: boolean, toggle: () => void) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  width?: string;
}

interface Pos { top?: number; bottom?: number; left?: number; right?: number; minWidth: number }

/** Popover menu. The panel is fixed-positioned so scroll containers and overflow-hidden parents never clip it. */
export function Menu({ trigger, children, align = 'right', width = 'w-60' }: MenuProps) {
  const [pos, setPos] = useState<Pos | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const open = pos !== null;
  const close = () => setPos(null);

  function toggle() {
    if (open) return close();
    const r = ref.current!.getBoundingClientRect();
    const up = r.bottom + 300 > window.innerHeight && r.top > window.innerHeight - r.bottom;
    setPos({
      ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
      ...(align === 'right' ? { right: window.innerWidth - r.right } : { left: r.left }),
      minWidth: r.width,
    });
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onScroll = (e: Event) => !ref.current?.contains(e.target as Node) && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      {trigger(open, toggle)}
      {pos && (
        <div
          style={pos}
          className={`anim-pop fixed z-50 max-h-[min(34rem,calc(100vh-1rem))] overflow-y-auto ${width} ${pos.bottom !== undefined ? 'origin-bottom' : 'origin-top'} rounded-xl border border-line bg-surface p-1 text-sm shadow-pop`}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ icon, children, onClick, danger, hint }: { icon?: ReactNode; children: ReactNode; onClick: () => void; danger?: boolean; hint?: string }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-sunken ${danger ? 'text-danger' : ''}`}>
      {icon && <span className="shrink-0 opacity-80">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block">{children}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </button>
  );
}

export function StatusDot({ color, className = '' }: { color: string; className?: string }) {
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${className}`} style={{ background: color } as CSSProperties} />;
}

export function InlineInput({ initial = '', placeholder, onSubmit, onCancel }: { initial?: string; placeholder: string; onSubmit: (v: string) => void; onCancel: () => void }) {
  const [v, setV] = useState(initial);
  return (
    <input
      autoFocus
      value={v}
      placeholder={placeholder}
      onChange={(e) => setV(e.target.value)}
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && v.trim()) onSubmit(v.trim());
        else if (e.key === 'Escape') onCancel();
      }}
      onBlur={() => (v.trim() && v.trim() !== initial ? onSubmit(v.trim()) : onCancel())}
      className="anim-grow w-full rounded-lg border border-brand bg-surface px-3 py-2 text-sm outline-none ring-2 ring-brand/20 placeholder:text-muted"
    />
  );
}

export interface Option<T extends string> {
  value: T;
  label: string;
  dot?: string;
}

interface SelectProps<T extends string> {
  value: T | null;
  options: Option<T>[];
  onChange: (v: T) => void;
  label: string;
  /** Shown on the trigger when nothing is selected. */
  placeholder?: string;
  /** chip: quiet inline control for cards and rows. field: full-width form input. button: toolbar button. */
  variant?: 'chip' | 'field' | 'button';
}

/** Styled replacement for the native select. */
export function Select<T extends string>({ value, options, onChange, label, placeholder, variant = 'field' }: SelectProps<T>) {
  const current = options.find((o) => o.value === value);
  const look =
    variant === 'chip' ? 'h-8 gap-2 rounded-lg px-2 text-xs text-muted hover:bg-sunken hover:text-ink'
    : variant === 'button' ? 'h-9 gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium hover:bg-sunken'
    : 'h-10 w-full justify-between gap-2 rounded-lg border border-line bg-sunken px-3 text-sm hover:border-muted/50';
  return (
    <Menu
      align="left"
      width={variant === 'field' ? 'w-auto' : 'w-56'}
      trigger={(open, toggle) => (
        <button
          type="button"
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={toggle}
          className={`${look} ${open ? 'border-brand ring-2 ring-brand/20' : ''} inline-flex items-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/40`}
        >
          <span className="flex min-w-0 items-center gap-2">
            {current?.dot && <StatusDot color={current.dot} />}
            <span className="truncate">{current?.label ?? placeholder ?? label}</span>
          </span>
          <ChevronDown size={variant === 'chip' ? 14 : 16} className={`shrink-0 text-muted transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
        </button>
      )}
    >
      {(close) => options.map((o) => (
        <button
          key={o.value}
          role="option"
          aria-selected={o.value === value}
          onClick={() => { close(); if (o.value !== value) onChange(o.value); }}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-sunken ${o.value === value ? 'font-medium' : ''}`}
        >
          {o.dot ? <StatusDot color={o.dot} /> : <span className="w-2" />}
          <span className="min-w-0 flex-1 truncate">{o.label}</span>
          {o.value === value && <Check size={16} className="shrink-0 text-brand" />}
        </button>
      ))}
    </Menu>
  );
}
