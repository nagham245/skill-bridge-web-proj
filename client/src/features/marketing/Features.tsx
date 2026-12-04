import { useState, type ComponentType, type ReactNode } from 'react';
import {
  AtSign,
  BarChart3,
  Bell,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Circle,
  CircleDot,
  Crown,
  FolderKanban,
  MessagesSquare,
  Plus,
  SendHorizontal,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Reveal, trackPointer } from '@/components/ui/Reveal';
import { cn } from '@/components/ui/cn';
import { useCountUp, useCycle, useInView } from '@/lib/motion';
import { CREW } from './Hero';
import { Accent, SectionHeading } from './SectionHeading';

/* ---------------- card illustrations (each receives `on` once the card is visible) ---------------- */

// Back to front: the last entry is the card on top of the stack.
const PROJECTS = [
  { name: 'Study Planner', status: 'Completed', tone: 'text-ok bg-ok/12' },
  { name: 'Robotics Club Site', status: 'Open', tone: 'text-info bg-info/12' },
  { name: 'Campus Events App', status: 'In progress', tone: 'text-warn bg-warn/12' },
];

function ProjectsArt({ on }: { on: boolean }) {
  const pct = useCountUp(68, on);
  return (
    <div className="relative mx-auto h-full max-w-md">
      {PROJECTS.map((p, i) => (
        <div
          key={p.name}
          className="glass absolute inset-x-0 rounded-xl p-4 shadow-(--shadow-pop) transition-transform duration-500 group-hover:-translate-y-1"
          style={{
            top: `${i * 18}px`,
            transform: `scale(${1 - (2 - i) * 0.05})`,
            zIndex: i,
            opacity: i === 2 ? 1 : 0.55 + i * 0.15,
          }}
        >
          <div className="flex items-center gap-3">
            <span className="grid size-8 place-items-center rounded-lg bg-brand-500/20 text-brand-200">
              <FolderKanban className="size-4" />
            </span>
            <p className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{p.name}</p>
            <span className={cn('rounded-full px-2 py-0.5 text-[10.5px] font-medium', p.tone)}>{p.status}</span>
          </div>
          {i === 2 && (
            <>
              <div className="mt-4 flex items-center justify-between text-[11px] text-ink-3">
                <span>Progress</span>
                <span className="text-ink tabular-nums">{pct}%</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-300 " style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-3 flex -space-x-1.5">
                {CREW.slice(0, 4).map((c) => (
                  <Avatar key={c.id} name={c.name} id={c.id} size="xs" className="ring-2 ring-surface-2" />
                ))}
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

function TasksArt({ on }: { on: boolean }) {
  const s = useCycle(3, 2000, on);
  const states = [
    { label: 'To do', icon: Circle, cls: 'text-ink-2 bg-white/[0.06]' },
    { label: 'In progress', icon: CircleDot, cls: 'text-warn bg-warn/12' },
    { label: 'Done', icon: CheckCircle2, cls: 'text-ok bg-ok/12' },
  ];
  const st = states[s];
  return (
    <div className="space-y-2">
      <div className="glass rounded-xl p-3">
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-medium">Build sign-up form</span>
          <span key={s} className={cn('inline-flex animate-scale-in items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium', st.cls)}>
            <st.icon className="size-3" />
            {st.label}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2 text-[11px] text-ink-3">
          <Avatar name={CREW[3].name} id={CREW[3].id} size="xs" className="size-4 text-[7px]" />
          <CalendarClock className="size-3" /> Due in 3 days
          <span className="ml-auto text-[#ff9aa5]">High</span>
        </div>
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-dashed border-white/10 px-3 py-2 text-[11.5px] text-ink-3">
        <Plus className="size-3.5" /> Add task
      </div>
    </div>
  );
}

function TeamArt() {
  return (
    <div className="relative mx-auto grid size-36 place-items-center">
      <span className="absolute inset-0 rounded-full border border-dashed border-brand-300/20" />
      <span className="absolute inset-5 rounded-full border border-brand-300/15" />
      <div className="absolute inset-0 animate-spin-slow">
        {CREW.slice(1, 5).map((c, i) => (
          <span key={c.id} className="absolute top-1/2 left-1/2" style={{ transform: `rotate(${i * 90}deg) translateX(72px)` }}>
            <span className="-mt-3 -ml-3 block animate-spin-slow [animation-direction:reverse]">
              <span className="block" style={{ transform: `rotate(-${i * 90}deg)` }}>
                <Avatar name={c.name} id={c.id} size="xs" className="ring-2 ring-canvas" />
              </span>
            </span>
          </span>
        ))}
      </div>
      <span className="relative grid size-12 place-items-center rounded-full bg-brand-500 text-white shadow-[0_0_30px_-4px_rgb(67_102_241/0.9)]">
        <Users className="size-5" />
      </span>
    </div>
  );
}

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

const ALERTS = [
  { icon: UserPlus, title: 'Invitation to Campus Events', meta: 'Invitation', tone: 'text-brand-200 bg-brand-500/15' },
  { icon: CheckSquare, title: 'Task assigned: Build sign-up form', meta: 'Task assigned', tone: 'text-ok bg-ok/12' },
  { icon: AtSign, title: 'New message from Omar', meta: 'Message', tone: 'text-info bg-info/12' },
  { icon: CalendarClock, title: '“Write tests” is due tomorrow', meta: 'Deadline', tone: 'text-warn bg-warn/12' },
];

function NotificationsArt({ on }: { on: boolean }) {
  const top = useCycle(ALERTS.length, 2400, on);
  const list = [0, 1, 2].map((k) => ALERTS[(top + k) % ALERTS.length]);
  return (
    <div className="relative h-full">
      {list.map((a, k) => (
        <div
          key={`${top}-${k}`}
          className={cn('glass absolute inset-x-0 flex items-center gap-3 rounded-xl px-3 py-2.5 shadow-(--shadow-pop)', k === 0 && 'animate-drop-in')}
          style={{ top: `${k * 14}px`, transform: `scale(${1 - k * 0.05})`, zIndex: 3 - k, opacity: 1 - k * 0.3 }}
        >
          <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', a.tone)}>
            <a.icon className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-medium">{a.title}</p>
            <p className="text-[10.5px] text-ink-3">{a.meta} · just now</p>
          </div>
        </div>
      ))}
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
              role === r ? 'bg-brand-500 text-white shadow' : 'text-ink-3 hover:text-ink'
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
  className?: string;
  artClass: string;
  art: (on: boolean) => ReactNode;
}

const FEATURES: Feature[] = [
  {
    icon: FolderKanban,
    title: 'Project management',
    text: 'Create projects with the skills they need, set visibility and status, and run several at once without losing track.',
    className: 'md:col-span-2',
    artClass: 'h-44',
    art: (on) => <ProjectsArt on={on} />,
  },
  {
    icon: MessagesSquare,
    title: 'Real-time chat',
    text: 'Every project has its own chat with full history. Messages arrive instantly for everyone on the team.',
    className: 'lg:row-span-2',
    artClass: 'h-64 lg:h-[23rem]',
    art: (on) => <ChatArt on={on} />,
  },
  {
    icon: CheckSquare,
    title: 'Task management',
    text: 'A shared board with priorities, assignees and deadlines, plus reminders before work is late.',
    artClass: 'h-32',
    art: (on) => <TasksArt on={on} />,
  },
  {
    icon: Users,
    title: 'Team collaboration',
    text: 'Invite people whose skills fit, see who covers what, and keep the whole team on the same page.',
    artClass: 'h-40',
    art: () => <TeamArt />,
  },
  {
    icon: Bell,
    title: 'Notifications',
    text: 'Invitations, assignments, messages and deadlines show up the moment they happen.',
    artClass: 'h-36',
    art: (on) => <NotificationsArt on={on} />,
  },
  {
    icon: BarChart3,
    title: 'Progress tracking',
    text: 'Completion, overdue work and per-member contribution for every project you are part of.',
    artClass: 'h-36',
    art: (on) => <ProgressArt on={on} />,
  },
  {
    icon: Crown,
    title: 'Member and leader roles',
    text: 'Clear permissions for each role, so the right people can make the right changes.',
    artClass: 'h-40',
    art: () => <RolesArt />,
  },
];

function FeatureCard({ f, index }: { f: Feature; index: number }) {
  const [ref, on] = useInView<HTMLDivElement>({ threshold: 0.3 });
  return (
    <Reveal delay={(index % 3) * 90} className={cn('h-full', f.className)}>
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
        <div className={cn('relative mt-6 shrink-0 grow', f.artClass)} aria-hidden={index !== 6}>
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
          text="From the first invitation to the final task, SkillBridge keeps projects, people and conversations connected."
        />
        <div className="mt-16 grid auto-rows-auto gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <FeatureCard key={f.title} f={f} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
