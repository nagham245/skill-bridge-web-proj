import type { PointerEvent as ReactPointerEvent } from 'react';
import type { CSSProperties, ElementType, ReactNode } from 'react';
import { useInView } from '@/lib/motion';
import { cn } from './cn';

/**
 * Fades and lifts its children in the first time they scroll into view.
 * Pass `delay` (ms) to stagger siblings. Under prefers-reduced-motion the content is simply shown.
 */
export function Reveal({
  as: Tag = 'div',
  delay = 0,
  className,
  style,
  children,
  ...rest
}: {
  as?: ElementType;
  delay?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
} & Record<string, unknown>) {
  const [ref, inView] = useInView<HTMLElement>();
  return (
    <Tag
      ref={ref}
      data-shown={inView}
      className={cn('reveal', className)}
      style={{ ...style, '--reveal-delay': `${delay}ms` } as CSSProperties}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Updates --mx / --my on the element so `.spotlight` cards can follow the pointer. */
export function trackPointer(e: ReactPointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
}
