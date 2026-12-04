import { useEffect, useState, type ReactNode } from 'react';
import { ArrowRight, Bell, CheckCircle2, Circle, CircleDot, FolderKanban, LogIn, MessagesSquare, ShieldCheck, Sparkles, Target, Zap } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/components/ui/cn';
import { useAuth } from '@/context/AuthContext';
import { useCycle, usePrefersReducedMotion } from '@/lib/motion';
import { GlowArc, GridLines, StarField } from './Backdrop';

// Illustrative people for the animated scene. They are clearly example content, not users or statistics.
export const CREW = [
  { id: 1, name: 'Lina Haddad' },
  { id: 2, name: 'Omar Saleh' },
  { id: 3, name: 'Sara Kim' },
  { id: 4, name: 'Yusuf Ali' },
  { id: 5, name: 'Maya Chen' },
  { id: 6, name: 'Adam Noor' },
];

export function Hero() {
  const { user } = useAuth();
  return (
    <section id="top" className="relative isolate overflow-hidden pt-28 pb-16 sm:pt-36 sm:pb-24">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        {/* light beam from the top-left corner */}
        <div className="absolute -top-40 -left-40 h-[640px] w-[640px] rotate-[-25deg] bg-[conic-gradient(from_200deg_at_0%_0%,transparent,rgb(67_102_241/0.28),transparent_22%)] blur-3xl" />
        <StarField count={60} />
        <GridLines className="[mask-image:radial-gradient(60%_55%_at_50%_35%,black,transparent)]" />
        <GlowArc className="top-[400px] aspect-square w-[220%] sm:top-[250px] sm:aspect-[1.6/1] sm:w-[130%] lg:w-[118%]" />
        <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-b from-transparent to-canvas" />
      </div>

      <div className="mx-auto max-w-6xl px-5 text-center">
        <p className="mx-auto inline-flex animate-fade-up items-center gap-2 rounded-full border border-white/10 bg-canvas/70 px-3.5 py-1.5 text-xs text-ink-2 shadow-[0_0_24px_-6px_rgb(67_102_241/0.6)] backdrop-blur">
          <Sparkles className="size-3.5 text-brand-300" aria-hidden />
          Skill-matched teams for real projects
        </p>
        <h1 className="mx-auto mt-6 max-w-4xl animate-fade-up text-[2.7rem] leading-[1.04] font-semibold tracking-[-0.04em] [animation-delay:70ms] sm:text-6xl lg:text-[4.6rem]">
          Bridge skills.
          <br />
          <span className="bg-gradient-to-r from-brand-100 via-brand-300 to-brand-400 bg-clip-text pr-1 font-serif font-normal tracking-[-0.02em] text-transparent italic">
            Build together.
          </span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl animate-fade-up text-base leading-relaxed text-ink-2 [animation-delay:140ms] sm:text-lg">
          SkillBridge matches people to projects by the skills they actually have, then gives the team one place to plan tasks, chat, share files and track progress.
        </p>
        <div className="mt-9 flex animate-fade-up flex-wrap justify-center gap-3 [animation-delay:210ms]">
          {user ? (
            <ButtonLink to="/dashboard" size="lg" icon={<ArrowRight className="size-4" />} className="group flex-row-reverse px-6">
              Open your dashboard
            </ButtonLink>
          ) : (
            <>
              <ButtonLink
                to="/register"
                size="lg"
                icon={<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />}
                className="group flex-row-reverse px-6 hover:shadow-[0_10px_30px_-8px_rgb(67_102_241/0.9)]"
              >
                Get started free
              </ButtonLink>
              <ButtonLink to="/login" size="lg" variant="outline" icon={<LogIn className="size-4" />} className="bg-canvas/40 px-6 backdrop-blur">
                Log in
              </ButtonLink>
            </>
          )}
        </div>
        <ul className="mt-8 flex animate-fade-up flex-wrap justify-center gap-x-6 gap-y-2 text-[13px] text-ink-3 [animation-delay:280ms]">
          {[
            [Target, 'Explainable skill matching'],
            [Zap, 'Real-time chat and alerts'],
            [ShieldCheck, 'Role-based access'],
          ].map(([Icon, t]) => {
            const I = Icon as typeof Target;
            return (
              <li key={t as string} className="inline-flex items-center gap-1.5">
                <I className="size-3.5 text-brand-300" aria-hidden />
                {t as string}
              </li>
            );
          })}
        </ul>
      </div>

      <HeroScene />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Animated collaboration scene                                        */
/* ------------------------------------------------------------------ */

const TASK_STATES = [
  { label: 'To do', icon: Circle, cls: 'text-ink-2 bg-white/[0.06]' },
  { label: 'In progress', icon: CircleDot, cls: 'text-warn bg-warn/12' },
  { label: 'Done', icon: CheckCircle2, cls: 'text-ok bg-ok/12' },
];

const ALERTS = [
  { icon: FolderKanban, text: 'You were assigned “Design onboarding”', tone: 'text-brand-300 bg-brand-500/15' },
  { icon: MessagesSquare, text: 'New message in Campus Events', tone: 'text-info bg-info/12' },
  { icon: CheckCircle2, text: 'Sara accepted your invitation', tone: 'text-ok bg-ok/12' },
];

function Float({ className, delay = 0, children }: { className?: string; delay?: number; children: ReactNode }) {
  return (
    <div className={cn('animate-fade-up', className)} style={{ animationDelay: `${450 + delay}ms` }}>
      <div className="animate-float" style={{ animationDelay: `${delay * 3}ms` }}>
        {children}
      </div>
    </div>
  );
}

function HeroScene() {
  const reduced = usePrefersReducedMotion();
  const taskState = useCycle(TASK_STATES.length, 2600);
  const alert = useCycle(ALERTS.length, 3400);
  const [progress, setProgress] = useState(reduced ? 68 : 12);
  useEffect(() => {
    const t = window.setTimeout(() => setProgress(68), 700);
    return () => window.clearTimeout(t);
  }, []);
  const st = TASK_STATES[taskState];
  const al = ALERTS[alert];

  return (
    <div className="relative mx-auto mt-14 max-w-5xl px-5 sm:mt-20" aria-hidden>
      <div className="relative flex flex-col items-center gap-4 md:block md:h-[440px]">
        {/* orbit rings with teammates travelling around the project */}
        <div className="pointer-events-none absolute top-1/2 left-1/2 hidden size-[520px] -translate-1/2 md:block">
          <div className="absolute inset-0 rounded-full border border-dashed border-brand-300/15" />
          <div className="absolute inset-[70px] rounded-full border border-brand-300/10" />
          <div className="absolute inset-0" style={{ animation: 'spin 60s linear infinite' }}>
            {[0, 120, 240].map((deg, i) => (
              <span key={deg} className="absolute top-1/2 left-1/2" style={{ transform: `rotate(${deg}deg) translateX(260px)` }}>
                <span className="-ml-4 -mt-4 block" style={{ animation: 'spin 60s linear infinite reverse' }}>
                  <span className="block" style={{ transform: `rotate(-${deg}deg)` }}>
                    <Avatar name={CREW[i + 2].name} id={CREW[i + 2].id} className="ring-4 ring-canvas" />
                  </span>
                </span>
              </span>
            ))}
          </div>
        </div>

        {/* connectors from the hub to the floating cards */}
        <svg className="pointer-events-none absolute inset-0 hidden size-full md:block" viewBox="0 0 1000 440" preserveAspectRatio="none">
          {['M500 220 C 380 220, 330 110, 250 95', 'M500 220 C 620 220, 680 110, 760 90', 'M500 220 C 400 240, 330 330, 230 350', 'M500 220 C 610 240, 680 330, 780 345'].map((d) => (
            <path key={d} d={d} fill="none" stroke="rgb(109 138 246 / 0.35)" strokeWidth="1.2" strokeDasharray="4 8" vectorEffect="non-scaling-stroke" className="animate-dash" />
          ))}
        </svg>

        {/* project hub */}
        <div className="relative z-10 w-full max-w-[350px] animate-scale-in [animation-delay:350ms] md:absolute md:top-1/2 md:left-1/2 md:-translate-1/2">
          <div className="absolute -inset-8 -z-10 rounded-full bg-brand-500/20 blur-3xl" />
          <div className="glass rounded-2xl p-5 text-left shadow-(--shadow-pop)">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-brand-500 text-white shadow-[0_6px_18px_-6px_rgb(67_102_241/0.9)]">
                <FolderKanban className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">Campus Events App</p>
                <p className="text-xs text-ink-3">Led by {CREW[0].name}</p>
              </div>
              <span className="rounded-full bg-warn/12 px-2 py-0.5 text-[11px] font-medium text-warn">In progress</span>
            </div>
            <p className="label-eyebrow mt-5">Required skills</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {['React', 'Figma', 'Node.js', 'SQL'].map((s, i) => (
                <span
                  key={s}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11.5px]',
                    i < 3 ? 'border-ok/25 bg-ok/[0.08] text-[#9be3c6]' : 'border-white/10 bg-white/[0.03] text-ink-3'
                  )}
                >
                  {i < 3 ? <CheckCircle2 className="size-3" /> : <Circle className="size-3" />}
                  {s}
                </span>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between text-xs">
              <span className="text-ink-2">Tasks done</span>
              <span className="font-medium text-ink tabular-nums">{progress}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-300 transition-[width] duration-[1600ms] ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-4 flex items-center justify-between">
              <div className="flex -space-x-1.5">
                {CREW.slice(0, 4).map((c) => (
                  <Avatar key={c.id} name={c.name} id={c.id} size="xs" className="ring-2 ring-surface-2" />
                ))}
                <span className="inline-grid size-6 place-items-center rounded-full bg-surface-3 text-[10px] text-ink-2 ring-2 ring-surface-2">+2</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-ok">
                <span className="relative flex size-1.5">
                  <span className="absolute inset-0 animate-ping-soft rounded-full bg-ok" />
                  <span className="relative size-1.5 rounded-full bg-ok" />
                </span>
                Live
              </span>
            </div>
          </div>
        </div>

        {/* task card: status moves along the board */}
        <Float className="hidden md:absolute md:top-4 md:left-0 md:block lg:left-2" delay={0}>
          <div className="glass w-60 rounded-xl p-3.5 text-left shadow-(--shadow-pop)">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#ff9aa5]">High priority</span>
              <span key={st.label} className={cn('inline-flex animate-scale-in items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium', st.cls)}>
                <st.icon className="size-3" />
                {st.label}
              </span>
            </div>
            <p className="mt-2 text-[13.5px] font-medium">Design onboarding screens</p>
            <div className="mt-3 flex items-center gap-2 text-[11px] text-ink-3">
              <Avatar name={CREW[2].name} id={CREW[2].id} size="xs" />
              {CREW[2].name.split(' ')[0]} · due Friday
            </div>
          </div>
        </Float>

        {/* chat card with a typing indicator */}
        <Float className="hidden md:absolute md:top-0 md:right-0 md:block lg:right-2" delay={180}>
          <div className="glass w-64 space-y-2.5 rounded-xl p-3.5 text-left shadow-(--shadow-pop)">
            <div className="flex gap-2">
              <Avatar name={CREW[1].name} id={CREW[1].id} size="xs" />
              <div className="rounded-lg rounded-tl-sm bg-white/[0.05] px-2.5 py-1.5 text-[12px] text-ink-2">
                <span className="text-brand-300">@Lina</span> the API is ready for review
              </div>
            </div>
            <div className="flex flex-row-reverse gap-2">
              <Avatar name={CREW[0].name} id={CREW[0].id} size="xs" />
              <div className="rounded-lg rounded-tr-sm bg-brand-500/25 px-2.5 py-1.5 text-[12px] text-ink">On it, merging today</div>
            </div>
            <div className="flex items-center gap-2 pl-8 text-[11px] text-ink-3">
              <span className="flex gap-0.5">
                {[0, 150, 300].map((d) => (
                  <span key={d} className="size-1 animate-blink rounded-full bg-ink-3" style={{ animationDelay: `${d}ms` }} />
                ))}
              </span>
              Sara is typing
            </div>
          </div>
        </Float>

        {/* skill match */}
        <Float className="hidden md:absolute md:bottom-6 md:left-4 md:block lg:left-10" delay={320}>
          <div className="glass w-52 rounded-xl p-3.5 text-left shadow-(--shadow-pop)">
            <p className="label-eyebrow">Your skill match</p>
            <div className="mt-1.5 flex items-end justify-between">
              <span className="text-xl font-semibold">3 of 4</span>
              <span className="text-[11px] text-ok">skills covered</span>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={cn('h-1.5 rounded-full', i < 3 ? 'bg-brand-400' : 'bg-white/[0.08]')} />
              ))}
            </div>
          </div>
        </Float>

        {/* notification toast, cycles through event types */}
        <Float className="w-full max-w-[350px] md:absolute md:right-2 md:bottom-4 md:w-auto lg:right-8" delay={460}>
          <div className="glass flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left shadow-(--shadow-pop) md:w-72">
            <span className="relative grid size-9 shrink-0 place-items-center rounded-lg bg-white/[0.05] text-ink-2">
              <Bell className="size-4" />
              <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-brand-400 ring-2 ring-surface-2" />
            </span>
            <div key={alert} className="min-w-0 flex-1 animate-fade-up">
              <p className="truncate text-[12.5px] font-medium">{al.text}</p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-ink-3">
                <span className={cn('grid size-4 place-items-center rounded', al.tone)}>
                  <al.icon className="size-2.5" />
                </span>
                just now
              </p>
            </div>
          </div>
        </Float>
      </div>
    </div>
  );
}
