import type { ReactNode } from 'react';
import { AlertTriangle, Info, Loader2, RotateCw, CheckCircle2, XCircle } from 'lucide-react';
import { cn } from './cn';
import { Button } from './Button';
import { errorMessage, ApiError } from '@/api/client';

export function Spinner({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn('inline-flex items-center gap-2 text-ink-3', className)}>
      <Loader2 className="size-4 animate-spin" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status">
      {/* appears after a short delay so fast loads don't flash a spinner */}
      <span className="relative grid size-10 animate-fade-in place-items-center [animation-delay:150ms]">
        <span className="absolute inset-0 rounded-full border-2 border-brand-500/15" aria-hidden />
        <Loader2 className="size-10 animate-spin text-brand-400 [stroke-width:1.5]" aria-hidden />
      </span>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('skeleton-shimmer rounded-md', className)} />;
}

export function SkeletonRows({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('space-y-3', className)} role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, description, action, className }: { icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex animate-fade-up flex-col items-center justify-center px-6 py-12 text-center', className)}>
      {icon && (
        <div className="relative mb-4">
          <div className="absolute -inset-3 rounded-full bg-brand-500/10 blur-xl" aria-hidden />
          <div className="relative grid size-12 place-items-center rounded-xl border border-line-strong bg-gradient-to-b from-surface-3 to-surface-2 text-brand-300 shadow-(--shadow-card)">{icon}</div>
        </div>
      )}
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-ink-3">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, className, title }: { error: unknown; onRetry?: () => void; className?: string; title?: string }) {
  const status = error instanceof ApiError ? error.status : undefined;
  const heading = title ?? (status === 404 ? 'Not found' : status === 403 ? 'Access denied' : 'Could not load this');
  return (
    <div className={cn('flex animate-fade-up flex-col items-center px-6 py-12 text-center', className)} role="alert">
      <div className="mb-4 grid size-12 place-items-center rounded-xl border border-danger/30 bg-danger/10 text-danger-soft">
        <AlertTriangle className="size-5" aria-hidden />
      </div>
      <h3 className="text-[15px] font-semibold">{heading}</h3>
      <p className="mt-1.5 max-w-md text-sm text-ink-3">{errorMessage(error)}</p>
      {onRetry && status !== 404 && status !== 403 && (
        <Button variant="secondary" size="sm" className="mt-5" icon={<RotateCw className="size-3.5" />} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

const calloutTone = {
  info: { cls: 'border-info/30 bg-info/[0.07] text-info-soft', Icon: Info },
  warn: { cls: 'border-warn/30 bg-warn/[0.07] text-warn-soft', Icon: AlertTriangle },
  danger: { cls: 'border-danger/30 bg-danger/[0.08] text-danger-soft', Icon: XCircle },
  ok: { cls: 'border-ok/30 bg-ok/[0.07] text-ok-soft', Icon: CheckCircle2 },
};

export function Callout({ tone = 'info', title, children, className, action }: { tone?: keyof typeof calloutTone; title?: ReactNode; children?: ReactNode; className?: string; action?: ReactNode }) {
  const { cls, Icon } = calloutTone[tone];
  return (
    <div className={cn('flex gap-3 rounded-lg border px-3.5 py-3 text-sm', cls, className)} role={tone === 'danger' ? 'alert' : 'note'}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={cn('text-[13px] leading-relaxed opacity-90', title && 'mt-0.5')}>{children}</div>}
      </div>
      {action}
    </div>
  );
}
