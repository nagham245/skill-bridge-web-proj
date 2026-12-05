import { cn } from './cn';
import { initials } from '@/lib/format';

// Muted, distinct backgrounds so members are recognisable without photos (the API has no avatars).
const PALETTE = ['#5b47d6', '#2f7dd1', '#1f8f6c', '#b26a1d', '#a8436b', '#6a5acd', '#3a8a96', '#8a5a2b'];
const colorFor = (seed: number | string) => {
  const n = typeof seed === 'number' ? seed : [...seed].reduce((a, c) => a + c.charCodeAt(0), 0);
  return PALETTE[Math.abs(n) % PALETTE.length];
};

const sizes = { xs: 'size-6 text-[10px]', sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-14 text-lg', xl: 'size-20 text-2xl' };

export function Avatar({ name, id, size = 'sm', className }: { name: string; id?: number; size?: keyof typeof sizes; className?: string }) {
  return (
    <span
      className={cn('inline-grid shrink-0 place-items-center rounded-full font-semibold text-on-brand ring-1 ring-white/10 select-none', sizes[size], className)}
      style={{ backgroundColor: colorFor(id ?? name) }}
      aria-hidden
    >
      {initials(name) || '?'}
    </span>
  );
}

export function AvatarStack({ users, max = 4, size = 'xs' }: { users: { id: number; name: string }[]; max?: number; size?: 'xs' | 'sm' }) {
  const shown = users.slice(0, max);
  const rest = users.length - shown.length;
  return (
    <div className="flex items-center -space-x-1" aria-label={users.map((u) => u.name).join(', ')}>
      {shown.map((u) => (
        <Avatar key={u.id} id={u.id} name={u.name} size={size} className="ring-2 ring-surface" />
      ))}
      {rest > 0 && (
        <span className={cn('inline-grid place-items-center rounded-full bg-surface-3 font-medium text-ink-2 ring-2 ring-surface', sizes[size])}>+{rest}</span>
      )}
    </div>
  );
}
