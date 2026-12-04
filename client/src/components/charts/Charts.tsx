import { useState } from 'react';
import { cn } from '@/components/ui/cn';
import type { StatusCounts } from '@/lib/types';
import { TASK_STATUS_LABEL, TASK_STATUSES } from '@/lib/labels';

// Series colours validated for the dark surface (see styles.css --color-series-*).
export const STATUS_COLOR = {
  TODO: 'var(--color-series-todo)',
  IN_PROGRESS: 'var(--color-series-progress)',
  DONE: 'var(--color-series-done)',
} as const;

/** Legend that doubles as the data table: label, swatch and value are always visible. */
export function StatusLegend({ counts, className }: { counts: StatusCounts; className?: string }) {
  return (
    <ul className={cn('flex flex-wrap gap-x-5 gap-y-2 text-[13px]', className)}>
      {TASK_STATUSES.map((s) => (
        <li key={s} className="flex items-center gap-2">
          <span className="size-2.5 rounded-[3px]" style={{ background: STATUS_COLOR[s] }} aria-hidden />
          <span className="text-ink-2">{TASK_STATUS_LABEL[s]}</span>
          <span className="font-medium text-ink tabular-nums">{counts[s]}</span>
        </li>
      ))}
    </ul>
  );
}

/** Horizontal segmented bar of task statuses with a 2px gap between segments and hover detail. */
export function StatusBar({ counts, height = 10, className, showLegend = true }: { counts: StatusCounts; height?: number; className?: string; showLegend?: boolean }) {
  const total = TASK_STATUSES.reduce((a, s) => a + counts[s], 0);
  const [hover, setHover] = useState<string | null>(null);
  return (
    <div className={className}>
      <div
        className="flex w-full gap-[2px] overflow-hidden rounded-full bg-white/[0.05]"
        style={{ height }}
        role="img"
        aria-label={total ? TASK_STATUSES.map((s) => `${TASK_STATUS_LABEL[s]} ${counts[s]}`).join(', ') : 'No tasks'}
      >
        {total > 0 &&
          TASK_STATUSES.filter((s) => counts[s] > 0).map((s) => (
            <div
              key={s}
              className="relative h-full transition-opacity"
              style={{ width: `${(counts[s] / total) * 100}%`, background: STATUS_COLOR[s], opacity: hover && hover !== s ? 0.45 : 1 }}
              onMouseEnter={() => setHover(s)}
              onMouseLeave={() => setHover(null)}
              title={`${TASK_STATUS_LABEL[s]}: ${counts[s]} (${Math.round((counts[s] / total) * 100)}%)`}
            />
          ))}
      </div>
      {showLegend && <StatusLegend counts={counts} className="mt-3" />}
    </div>
  );
}

/** Ring showing one percentage (single series, so no legend: the caption names it). */
export function ProgressRing({ value, size = 132, stroke = 12, caption }: { value: number; size?: number; stroke?: number; caption?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${caption ?? 'Progress'}: ${Math.round(v)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.06)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-brand-400)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v / 100)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="absolute text-center">
        <p className="text-2xl font-semibold tabular-nums">{Math.round(v)}%</p>
        {caption && <p className="text-[11px] text-ink-3">{caption}</p>}
      </div>
    </div>
  );
}

/** Ranked horizontal bars for one measure; value labels sit outside the bar in text ink. */
export function BarList({ items, max, format = (n) => String(n), emptyText = 'No data yet' }: { items: { key: string | number; label: string; value: number; sub?: string }[]; max?: number; format?: (n: number) => string; emptyText?: string }) {
  if (!items.length) return <p className="py-6 text-center text-sm text-ink-3">{emptyText}</p>;
  const top = max ?? Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.key} className="group" title={`${i.label}: ${format(i.value)}`}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate text-ink-2 group-hover:text-ink">
              {i.label}
              {i.sub && <span className="ml-2 text-xs text-ink-3">{i.sub}</span>}
            </span>
            <span className="font-medium tabular-nums">{format(i.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/[0.05]">
            <div className="h-full rounded-full bg-brand-400 transition-[width] duration-500 group-hover:bg-brand-300" style={{ width: `${(i.value / top) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
