import { cn } from '@/components/ui/cn';

/**
 * SkillBridge mark: a bridge drawn as a network. People (nodes) on each bank are joined
 * through connected skills, with the shared skill at the apex.
 * Same geometry as src/assets/brand/logo-mark.svg and public/favicon.svg.
 */
export function LogoMark({ className, title = 'SkillBridge' }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn('size-8 shrink-0', className)} role="img" aria-label={title}>
      <rect width="40" height="40" rx="10" fill="#6D5AE6" />
      <path d="M6.5 29H33.5" stroke="#fff" strokeOpacity="0.5" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M13.5 19V29M26.5 19V29M20 13V29" stroke="#fff" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M7.5 29L13.5 19L20 13L26.5 19L32.5 29" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="7.5" cy="29" r="2.5" fill="#fff" />
      <circle cx="32.5" cy="29" r="2.5" fill="#fff" />
      <circle cx="13.5" cy="19" r="2.5" fill="#fff" />
      <circle cx="26.5" cy="19" r="2.5" fill="#fff" />
      <circle cx="20" cy="13" r="3.4" fill="#D9D1FF" stroke="#6D5AE6" strokeWidth="1.5" />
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
