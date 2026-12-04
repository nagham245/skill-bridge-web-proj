import type { ComponentType, ReactNode } from 'react';
import { CheckSquare, FileText, FolderPlus, ListChecks, Mail, MessagesSquare, Plus, TrendingUp } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Reveal } from '@/components/ui/Reveal';
import { cn } from '@/components/ui/cn';
import { useCountUp, useCycle, useInView } from '@/lib/motion';
import { CREW } from './Hero';
import { Accent, SectionHeading } from './SectionHeading';

/* Small illustrations, one per step. `on` is true once the section is in view. */

function CreateArt() {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 rounded-lg border border-dashed border-brand-300/35 px-3 py-2 text-[12px] text-brand-200">
        <Plus className="size-3.5" /> New project
      </div>
      <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.03] py-2 pr-2 pl-3">
        <Mail className="size-3.5 shrink-0 text-ink-3" />
        <span className="min-w-0 flex-1 truncate text-[12px] text-ink-2">Invite to Campus Events</span>
        <span className="rounded-md bg-brand-500 px-2 py-0.5 text-[11px] font-medium text-white">Accept</span>
      </div>
    </div>
  );
}

function OrganizeArt({ on }: { on: boolean }) {
  const step = useCycle(3, 1800, on);
  const cols = ['To do', 'Doing', 'Done'];
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {cols.map((c, i) => (
        <div key={c} className="min-h-[76px] rounded-lg bg-white/[0.03] p-1.5">
          <p className="mb-1.5 text-[10px] font-medium text-ink-3">{c}</p>
          <div className="space-y-1">
            {i === 0 && <span className="block h-4 rounded bg-white/[0.06]" />}
            {step === i && (
              <span className="flex animate-scale-in items-center gap-1 rounded border border-brand-400/40 bg-brand-500/20 px-1 py-0.5">
                <Avatar name={CREW[2].name} id={CREW[2].id} size="xs" className="size-3.5 text-[6px]" />
                <span className="h-1.5 flex-1 rounded bg-brand-200/50" />
              </span>
            )}
            {i === 2 && <span className="block h-4 rounded bg-ok/15" />}
          </div>
        </div>
      ))}
    </div>
  );
}

function CollaborateArt() {
  return (
    <div className="space-y-1.5">
      <div className="flex items-end gap-1.5">
        <Avatar name={CREW[1].name} id={CREW[1].id} size="xs" />
        <span className="rounded-lg rounded-bl-sm bg-white/[0.06] px-2.5 py-1 text-[11.5px] text-ink-2">Pushed the new layout</span>
      </div>
      <div className="flex flex-row-reverse items-end gap-1.5">
        <Avatar name={CREW[0].name} id={CREW[0].id} size="xs" />
        <span className="rounded-lg rounded-br-sm bg-brand-500/25 px-2.5 py-1 text-[11.5px]">Looks great 🎉</span>
      </div>
      <div className="ml-7 inline-flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[11px] text-ink-3">
        <FileText className="size-3" /> wireframes.pdf
      </div>
    </div>
  );
}

function TrackArt({ on }: { on: boolean }) {
  const pct = useCountUp(75, on, 1600);
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 64 64" className="size-[72px] -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgb(255 255 255 / 0.07)" strokeWidth="6" />
        <circle cx="32" cy="32" r={r} fill="none" stroke="url(#track-g)" strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
        <defs>
          <linearGradient id="track-g" x1="0" x2="1">
            <stop offset="0" stopColor="#4366f1" />
            <stop offset="1" stopColor="#97aefb" />
          </linearGradient>
        </defs>
        <text x="32" y="36" textAnchor="middle" fill="#eef0f8" fontSize="13" fontWeight="600" transform="rotate(90 32 32)">
          {pct}%
        </text>
      </svg>
      <div className="flex h-14 flex-1 items-end gap-1.5">
        {[40, 62, 48, 80, 70].map((h, i) => (
          <span
            key={i}
            className="flex-1 rounded-t bg-gradient-to-t from-brand-600/60 to-brand-300/80 transition-[height] duration-700 ease-out"
            style={{ height: on ? `${h}%` : '8%', transitionDelay: `${300 + i * 90}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

const STEPS: { icon: ComponentType<{ className?: string }>; title: string; text: string; art: (on: boolean) => ReactNode }[] = [
  { icon: FolderPlus, title: 'Create or join a project', text: 'Leaders post a project with the skills it needs. Members join by accepting an invitation.', art: () => <CreateArt /> },
  { icon: ListChecks, title: 'Organize tasks', text: 'Break the work into tasks with priorities, deadlines and a clear owner for each one.', art: (on) => <OrganizeArt on={on} /> },
  { icon: MessagesSquare, title: 'Collaborate with your team', text: 'Talk in the project chat, share files and get notified the moment something changes.', art: () => <CollaborateArt /> },
  { icon: TrendingUp, title: 'Track progress', text: 'See completion, overdue work and each member’s contribution as the project moves.', art: (on) => <TrackArt on={on} /> },
];

export function HowItWorks() {
  const [ref, on] = useInView<HTMLOListElement>({ threshold: 0.25 });
  const active = useCycle(STEPS.length, 2800, on);
  return (
    <section id="how" className="relative scroll-mt-20 overflow-hidden py-20 sm:py-28">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-line-strong to-transparent" aria-hidden />
      <div className="pointer-events-none absolute top-1/3 left-1/2 -z-10 h-[420px] w-[900px] -translate-x-1/2 rounded-full bg-brand-500/[0.07] blur-3xl" aria-hidden />
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading eyebrow="How it works" title={<>From idea to <Accent>finished project</Accent> in four steps</>} />

        <ol ref={ref} className="relative mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {/* connector: fills from left to right when the section comes into view */}
          <div className="absolute top-[22px] right-[12%] left-[12%] hidden h-px bg-line lg:block" aria-hidden>
            <div
              className="h-full origin-left bg-gradient-to-r from-brand-500 via-brand-300 to-brand-500 transition-transform duration-[1800ms] ease-out"
              style={{ transform: on ? 'scaleX(1)' : 'scaleX(0)' }}
            />
          </div>
          {STEPS.map((s, i) => {
            const isActive = on && active === i;
            return (
              <Reveal as="li" key={s.title} delay={i * 120} className="relative flex flex-col">
                <div className="flex items-center gap-3 lg:justify-center">
                  <span
                    className={cn(
                      'relative grid size-11 place-items-center rounded-full border bg-canvas transition-all duration-500',
                      isActive ? 'border-brand-300 text-brand-100 shadow-[0_0_0_6px_var(--color-canvas),0_0_24px_2px_rgb(67_102_241/0.6)]' : 'border-line-strong text-ink-3 shadow-[0_0_0_6px_var(--color-canvas)]'
                    )}
                  >
                    {isActive && <span className="absolute inset-0 animate-ping-soft rounded-full border border-brand-300/60" aria-hidden />}
                    <s.icon className="size-5" />
                  </span>
                  <span className="text-xs font-semibold text-brand-300 lg:hidden">Step {i + 1}</span>
                </div>
                <div
                  className={cn(
                    'mt-5 flex flex-1 flex-col rounded-2xl border p-5 transition-[border-color,background-color,transform] duration-500',
                    isActive ? 'border-brand-400/40 bg-surface/80 lg:-translate-y-1' : 'border-line bg-surface/40'
                  )}
                >
                  <div className="h-[92px]" aria-hidden>
                    {s.art(on)}
                  </div>
                  <p className="mt-5 hidden text-xs font-semibold text-brand-300 lg:block">Step {i + 1}</p>
                  <h3 className="mt-1 text-[17px] font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-3">{s.text}</p>
                </div>
              </Reveal>
            );
          })}
        </ol>
        <Reveal delay={200} className="mt-10 flex justify-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-4 py-2 text-[13px] text-ink-2">
            <CheckSquare className="size-4 text-ok" aria-hidden />
            Everything above happens inside SkillBridge, nothing to install.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
