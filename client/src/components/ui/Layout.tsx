import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from './cn';
import type { Pagination as P } from '@/lib/types';

export function Card({ className, children, as: As = 'section' }: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'article' }) {
  return <As className={cn('card', className)}>{children}</As>;
}

export function CardHeader({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 px-6 pt-5 pb-3', className)}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-ink-3">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1.5">{eyebrow}</div>}
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-3">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, icon, tone = 'brand', to }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: 'brand' | 'ok' | 'warn' | 'danger' | 'info'; to?: string }) {
  const toneCls = {
    brand: 'bg-brand-500/12 text-brand-200',
    ok: 'bg-ok/10 text-ok',
    warn: 'bg-warn/10 text-warn',
    danger: 'bg-danger/10 text-danger',
    info: 'bg-info/10 text-info',
  }[tone];
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12.5px] leading-snug text-ink-3 sm:text-[13px]">{label}</p>
        {icon && <span className={cn('grid size-8 shrink-0 place-items-center rounded-xl sm:size-9', toneCls)}>{icon}</span>}
      </div>
      <p className="mt-3 text-2xl leading-none sm:text-[28px] font-semibold tracking-tight tabular-nums">{value}</p>
      {hint && <div className="mt-2 text-xs text-ink-3">{hint}</div>}
    </>
  );
  return to ? (
    <NavLink to={to} className="card block p-4 sm:p-5 transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface-2/60">
      {body}
    </NavLink>
  ) : (
    <div className="card p-4 sm:p-5">{body}</div>
  );
}

export function ProgressBar({ value, className, tone = 'brand', label }: { value: number; className?: string; tone?: 'brand' | 'ok'; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]', className)}
      role="progressbar"
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-500', tone === 'ok' ? 'bg-ok' : 'bg-brand-400')} style={{ width: `${v}%` }} />
    </div>
  );
}

export function TabNav({ tabs, className }: { tabs: { to: string; label: string; end?: boolean; count?: number }[]; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const [edges, setEdges] = useState({ left: false, right: false });

  // Shows a fade and an arrow on each side that has more tabs out of view (on narrow screens).
  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, [measure, tabs.length]);

  // Centre the active tab so it is never hidden under a fade (does nothing when all tabs fit).
  useEffect(() => {
    const el = ref.current;
    const active = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && active && el.scrollWidth > el.clientWidth) {
      el.scrollLeft = active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2;
    }
    measure();
  }, [pathname, measure]);

  const nudge = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * 160, behavior: 'smooth' });

  return (
    <div className={cn('relative', className)}>
      <nav ref={ref} onScroll={measure} className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto border-b border-line px-1" aria-label="Sections">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              cn(
                'relative -mb-px flex h-10 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-medium transition-colors',
                isActive ? 'border-brand-400 text-ink' : 'border-transparent text-ink-3 hover:text-ink-2'
              )
            }
          >
            {t.label}
            {t.count !== undefined && t.count > 0 && <span className="rounded bg-white/[0.07] px-1.5 text-[11px] tabular-nums">{t.count}</span>}
          </NavLink>
        ))}
      </nav>
      {edges.left && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={() => nudge(-1)}
          className="absolute inset-y-0 -left-1 flex w-10 items-center justify-start bg-linear-to-r from-canvas via-canvas/90 to-transparent pb-px text-ink-2"
        >
          <ChevronLeft className="size-4" />
        </button>
      )}
      {edges.right && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={() => nudge(1)}
          className="absolute inset-y-0 -right-1 flex w-10 items-center justify-end bg-linear-to-l from-canvas via-canvas/90 to-transparent pb-px text-ink-2"
        >
          <ChevronRight className="size-4" />
        </button>
      )}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-lg border border-line bg-surface-2 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'h-7.5 shrink-0 rounded-md px-3 text-[13px] font-medium transition-colors',
            value === o.value ? 'bg-brand-500/20 text-brand-100 shadow-[inset_0_0_0_1px_rgb(67_102_241/0.35)]' : 'text-ink-3 hover:text-ink-2'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Pagination({ pagination, onPage }: { pagination?: P; onPage: (p: number) => void }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  const { page, totalPages, total } = pagination;
  return (
    <div className="flex items-center justify-between gap-4 pt-4 text-sm text-ink-3">
      <span className="tabular-nums">
        Page {page} of {totalPages} · {total} total
      </span>
      <div className="flex gap-1.5">
        <button
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2.5 hover:border-line-strong hover:text-ink disabled:opacity-40"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft className="size-4" /> Prev
        </button>
        <button
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2.5 hover:border-line-strong hover:text-ink disabled:opacity-40"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          Next <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}
