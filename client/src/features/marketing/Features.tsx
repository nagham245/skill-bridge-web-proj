import { useState, type ComponentType, type ReactNode } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Crown,
  MessagesSquare,
  Plus,
  SendHorizontal,
  User,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Reveal, trackPointer } from '@/components/ui/Reveal';
import { cn } from '@/components/ui/cn';
import { useCountUp, useCycle, useInView } from '@/lib/motion';
import { CREW } from './Hero';
import { Accent, SectionHeading } from './SectionHeading';

/* ---------------- card illustrations (each receives `on` once the card is visible) ---------------- */

const CHAT = [
  { who: 1, text: 'Can someone review the API routes?', me: false },
  { who: 0, text: 'On it! Pushing fixes tonight.', me: true },
  { who: 3, text: 'I uploaded the new wireframes.', me: false },
  { who: 2, text: 'Perfect, assigning the UI tasks now.', me: false },
];

function ChatArt({ on }: { on: boolean }) {
  const shown = useCycle(CHAT.length + 1, 1600, on);
  const count = on ? Math.max(1, shown) : 1;
  return (
    <div className="flex h-full flex-col justify-end gap-2.5">
      {CHAT.slice(0, Math.max(count, 2)).map((m, i) => {
        const c = CREW[m.who];
        return (
          <div key={i} className={cn('flex animate-fade-up items-end gap-2', m.me && 'flex-row-reverse')}>
            <Avatar name={c.name} id={c.id} size="xs" />
            <div className={cn('max-w-[80%] rounded-xl px-3 py-2 text-[12px]', m.me ? 'rounded-br-sm bg-brand-500/30 text-ink' : 'rounded-bl-sm bg-white/[0.06] text-ink-2')}>
              {!m.me && <p className="mb-0.5 text-[10.5px] font-medium text-brand-300">{c.name.split(' ')[0]}</p>}
              {m.text}
            </div>
          </div>
        );
      })}
      <div className="mt-1 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[12px] text-ink-3">
        <Plus className="size-3.5" />
        <span className="flex-1">Message the team…</span>
        <SendHorizontal className="size-3.5 text-brand-300" />
      </div>
    </div>
  );
}

function ProgressArt({ on }: { on: boolean }) {
  const done = useCountUp(12, on);
  const bars = [
    { label: 'To do', h: 35, cls: 'bg-series-todo' },
    { label: 'In progress', h: 55, cls: 'bg-series-progress' },
    { label: 'Done', h: 90, cls: 'bg-series-done' },
  ];
  return (
    <div className="flex h-full items-end gap-5">
      <div className="pb-1">
        <p className="text-3xl font-semibold tabular-nums">{done}</p>
        <p className="text-[11px] text-ink-3">tasks done</p>
        <p className="text-[10.5px] text-ink-3/70">Campus Events</p>
      </div>
      <div className="flex h-full flex-1 items-end gap-2">
        {bars.map((b, i) => (
          <div key={b.label} className="flex h-full flex-1 flex-col justify-end">
            <span
              className={cn('block rounded-t-md opacity-90 transition-[height] duration-1000 ease-out', b.cls)}
              style={{ height: on ? `${b.h}%` : '6%', transitionDelay: `${i * 120}ms` }}
            />
            <span className="mt-1.5 truncate text-center text-[10px] text-ink-3">{b.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function RolesArt() {
  const [role, setRole] = useState<'LEADER' | 'MEMBER'>('LEADER');
  const perms =
    role === 'LEADER'
      ? ['Create and edit projects', 'Invite and remove members', 'Create and assign tasks', 'Transfer leadership']
      : ['Accept project invitations', 'Update your own tasks', 'Chat and share files', 'Track team progress'];
  return (
    <div>
      <div className="inline-flex rounded-lg border border-white/10 bg-white/[0.03] p-0.5" role="tablist" aria-label="Role">
        {(['LEADER', 'MEMBER'] as const).map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={role === r}
            onClick={() => setRole(r)}
            onMouseEnter={() => setRole(r)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors',
              role === r ? 'bg-brand-500 text-on-brand shadow' : 'text-ink-3 hover:text-ink'
            )}
          >
            {r === 'LEADER' ? <Crown className="size-3.5" /> : <User className="size-3.5" />}
            {r === 'LEADER' ? 'Leader' : 'Member'}
          </button>
        ))}
      </div>
      <ul key={role} className="mt-3 space-y-1.5">
        {perms.map((p, i) => (
          <li key={p} className="flex animate-fade-up items-center gap-2 text-[12.5px] text-ink-2" style={{ animationDelay: `${i * 50}ms` }}>
            <CheckCircle2 className="size-3.5 shrink-0 text-brand-300" />
            {p}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- grid ---------------- */

interface Feature {
  icon: ComponentType<{ className?: string }>;
  title: string;
  text: string;
  art: (on: boolean) => ReactNode;
}

const FEATURES: Feature[] = [
  {
    icon: MessagesSquare,
    title: 'Real-time chat',
    text: 'Each project has its own chat. Messages and alerts arrive instantly.',
    art: (on) => <ChatArt on={on} />,
  },
  {
    icon: BarChart3,
    title: 'Progress tracking',
    text: 'Completion, overdue work and each member’s contribution at a glance.',
    art: (on) => <ProgressArt on={on} />,
  },
  {
    icon: Crown,
    title: 'Clear roles',
    text: 'Admins, leaders and members each see and change only what they should.',
    art: () => <RolesArt />,
  },
];

function FeatureCard({ f, index }: { f: Feature; index: number }) {
  const [ref, on] = useInView<HTMLDivElement>({ threshold: 0.3 });
  return (
    <Reveal delay={index * 90} className="h-full">
      <div
        ref={ref}
        onPointerMove={trackPointer}
        className="spotlight group flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-b from-surface/90 to-canvas p-6 transition-[border-color,transform,box-shadow] duration-300 hover:-translate-y-1 hover:border-brand-400/35 hover:shadow-[0_24px_50px_-24px_rgb(67_102_241/0.55)]"
      >
        <div className="flex items-start gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand-400/25 bg-brand-500/10 text-brand-300 transition-[transform,background-color] duration-300 group-hover:scale-110 group-hover:bg-brand-500/20">
            <f.icon className="size-5" />
          </span>
          <div>
            <h3 className="text-[17px] font-semibold tracking-tight">{f.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-3">{f.text}</p>
          </div>
        </div>
        <div className="relative mt-6 h-44 shrink-0 grow" aria-hidden={index !== 2}>
          {f.art(on)}
        </div>
      </div>
    </Reveal>
  );
}

export function Features() {
  return (
    <section id="features" className="relative scroll-mt-20 py-20 sm:py-28">
      <div className="pointer-events-none absolute top-40 -right-40 -z-10 size-[520px] rounded-full bg-brand-500/[0.08] blur-3xl" aria-hidden />
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading
          eyebrow="Features"
          title={
            <>
              Everything your team needs, <Accent>in one workspace</Accent>
            </>
          }
        />
        <div className="mt-16 grid gap-4 md:grid-cols-3">
          {FEATURES.map((f, i) => (
            <FeatureCard key={f.title} f={f} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
