import type { ReactNode } from 'react';
import { Reveal } from '@/components/ui/Reveal';
import { cn } from '@/components/ui/cn';

export function SectionHeading({ eyebrow, title, text, center = true, className }: { eyebrow: string; title: ReactNode; text?: ReactNode; center?: boolean; className?: string }) {
  return (
    <div className={cn('max-w-2xl', center && 'mx-auto text-center', className)}>
      <Reveal>
        <p className={cn('inline-flex items-center gap-2 text-[13px] font-semibold tracking-wide text-brand-300', center && 'justify-center')}>
          <span className="h-px w-5 bg-gradient-to-r from-transparent to-brand-300" aria-hidden />
          {eyebrow}
          <span className="h-px w-5 bg-gradient-to-l from-transparent to-brand-300" aria-hidden />
        </p>
      </Reveal>
      <Reveal delay={80}>
        <h2 className="mt-3 text-3xl leading-[1.12] font-semibold tracking-[-0.03em] text-balance sm:text-[2.6rem]">{title}</h2>
      </Reveal>
      {text && (
        <Reveal delay={160}>
          <p className="mt-4 text-base leading-relaxed text-pretty text-ink-2">{text}</p>
        </Reveal>
      )}
    </div>
  );
}

/** Accent text used inside section titles. */
export function Accent({ children }: { children: ReactNode }) {
  return <span className="bg-gradient-to-r from-brand-200 to-brand-400 bg-clip-text font-serif font-normal text-transparent italic">{children}</span>;
}
