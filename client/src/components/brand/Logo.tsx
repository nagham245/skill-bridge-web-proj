import { cn } from '@/components/ui/cn';

/**
 * SkillBridge mark: an arch joining two people (nodes) through a shared skill at the apex.
 * Same geometry as src/assets/brand/logo-mark.svg and public/favicon.svg.
 */
export function LogoMark({ className, title = 'SkillBridge' }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn('size-8 shrink-0', className)} role="img" aria-label={title}>
      <rect width="40" height="40" rx="10" fill="#6D5AE6" />
      <path d="M9 27C13 13.5 27 13.5 31 27" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path d="M6.5 27H33.5" stroke="#fff" strokeOpacity="0.45" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="9" cy="27" r="3.4" fill="#fff" />
      <circle cx="31" cy="27" r="3.4" fill="#fff" />
      <circle cx="20" cy="17" r="3.4" fill="#D9D1FF" stroke="#6D5AE6" strokeWidth="1.6" />
    </svg>
  );
}

export function Logo({ className, markClassName, variant = 'dark', compact }: { className?: string; markClassName?: string; variant?: 'dark' | 'light'; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark className={markClassName} title={compact ? 'SkillBridge' : ''} />
      {!compact && (
        <span className="text-[17px] font-semibold tracking-[-0.02em]" aria-label="SkillBridge">
          <span className={variant === 'dark' ? 'text-ink' : 'text-[#0f1530]'}>Skill</span>
          <span className={variant === 'dark' ? 'text-brand-300' : 'text-brand-600'}>Bridge</span>
        </span>
      )}
    </span>
  );
}
