import { useMemo } from 'react';
import { cn } from '@/components/ui/cn';

/** Deterministic pseudo-random numbers so the star field is the same on every render. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** A sparse field of small dots; about a third of them twinkle slowly. */
export function StarField({ count = 48, seed = 7, className }: { count?: number; seed?: number; className?: string }) {
  const stars = useMemo(() => {
    const r = seeded(seed);
    return Array.from({ length: count }, (_, i) => ({
      left: r() * 100,
      top: r() * 100,
      size: r() > 0.85 ? 2 : 1,
      twinkle: i % 3 === 0,
      delay: r() * 4,
    }));
  }, [count, seed]);
  return (
    <div className={cn('pointer-events-none absolute inset-0', className)} aria-hidden>
      {stars.map((s, i) => (
        <span
          key={i}
          className={cn('absolute rounded-full bg-brand-100', s.twinkle ? 'animate-blink' : 'opacity-40')}
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: s.size,
            height: s.size,
            animationDelay: `${s.delay}s`,
            animationDuration: `${3 + (i % 4)}s`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * A glowing horizon arc: a huge ellipse whose top rim is lit blue, fading out towards the bottom.
 * Used behind the hero headline and the final call to action.
 */
export function GlowArc({ className }: { className?: string }) {
  return (
    <div className={cn('pointer-events-none absolute left-1/2 -translate-x-1/2', className)} aria-hidden>
      <div className="absolute inset-0 animate-aurora rounded-[50%] bg-[radial-gradient(closest-side,transparent_88%,rgb(67_102_241/0.7)_95%,rgb(151_174_251/0.95)_99%,transparent)] blur-2xl" />
      <div className="absolute inset-[3%] rounded-[50%] border-t border-brand-200/50 bg-canvas shadow-[inset_0_50px_90px_-40px_rgb(109_138_246/0.6)]" />
    </div>
  );
}

/** Faint square grid that fades out from the centre. */
export function GridLines({ className, size = 56 }: { className?: string; size?: number }) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-0 bg-[linear-gradient(rgb(255_255_255/0.03)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.03)_1px,transparent_1px)]',
        className
      )}
      style={{ backgroundSize: `${size}px ${size}px` }}
      aria-hidden
    />
  );
}
