import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  ArrowRight,
  BarChart3,
  CheckSquare,
  Compass,
  FolderKanban,
  GraduationCap,
  Layers,
  Menu as MenuIcon,
  MessagesSquare,
  Radio,
  ShieldCheck,
  Sparkles,
  Target,
  UserRoundSearch,
  Users,
  X,
  Crown,
} from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { ButtonLink } from '@/components/ui/Button';
import { cn } from '@/components/ui/cn';
import { useAuth } from '@/context/AuthContext';
import { BridgeGraphic } from './BridgeGraphic';

// Real screenshots of the application (captured from the running app with demo data).
const screens = import.meta.glob<string>('@/assets/screens/*.webp', { eager: true, import: 'default' });
const screen = (name: string) => Object.entries(screens).find(([path]) => path.endsWith(`/${name}.webp`))?.[1];

const NAV = [
  { href: '#top', label: 'Home' },
  { href: '#features', label: 'Features' },
  { href: '#how', label: 'How it works' },
  { href: '#about', label: 'About' },
];

function Navbar() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <header className={cn('fixed inset-x-0 top-0 z-40 transition-colors duration-300', scrolled || open ? 'border-b border-line bg-canvas/85 backdrop-blur-md' : 'border-b border-transparent')}>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5">
        <a href="#top" aria-label="SkillBridge home">
          <Logo />
        </a>
        <nav className="hidden gap-1 md:flex" aria-label="Site">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-sm text-ink-2 transition-colors hover:text-ink">
              {n.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          {user ? (
            <ButtonLink to="/dashboard" icon={<ArrowRight className="size-4" />}>
              Open dashboard
            </ButtonLink>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-ink-2 transition-colors hover:text-ink">
                Log in
              </Link>
              <ButtonLink to="/register">Get started</ButtonLink>
            </>
          )}
        </div>
        <button className="ml-auto rounded-lg p-2 text-ink-2 md:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Menu">
          {open ? <X className="size-5" /> : <MenuIcon className="size-5" />}
        </button>
      </div>
      {open && (
        <div className="animate-fade-in border-t border-line px-5 py-4 md:hidden">
          <nav className="flex flex-col" aria-label="Site">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="py-2.5 text-sm text-ink-2">
                {n.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {user ? (
              <ButtonLink to="/dashboard" className="col-span-2">
                Open dashboard
              </ButtonLink>
            ) : (
              <>
                <ButtonLink to="/login" variant="secondary">
                  Log in
                </ButtonLink>
                <ButtonLink to="/register">Get started</ButtonLink>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

function BrowserFrame({ src, alt, className, priority }: { src?: string; alt: string; className?: string; priority?: boolean }) {
  return (
    <div className={cn('overflow-hidden rounded-xl border border-line-strong bg-surface shadow-(--shadow-pop)', className)}>
      <div className="flex h-8 items-center gap-1.5 border-b border-line bg-surface-2 px-3" aria-hidden>
        <span className="size-2.5 rounded-full bg-white/10" />
        <span className="size-2.5 rounded-full bg-white/10" />
        <span className="size-2.5 rounded-full bg-white/10" />
        <span className="mx-auto h-4 w-40 rounded bg-white/[0.04]" />
      </div>
      {src ? (
        <img src={src} alt={alt} className="block w-full" loading={priority ? 'eager' : 'lazy'} decoding="async" />
      ) : (
        <div className="grid aspect-[16/10] place-items-center text-sm text-ink-3">{alt}</div>
      )}
    </div>
  );
}

function SectionHeading({ eyebrow, title, text, center = true }: { eyebrow: string; title: ReactNode; text?: ReactNode; center?: boolean }) {
  return (
    <div className={cn('max-w-2xl', center && 'mx-auto text-center')}>
      <p className="text-[13px] font-semibold tracking-wide text-brand-300">{eyebrow}</p>
      <h2 className="mt-3 text-3xl leading-tight font-semibold tracking-tight sm:text-[2.5rem]">{title}</h2>
      {text && <p className="mt-4 text-base leading-relaxed text-ink-2">{text}</p>}
    </div>
  );
}

function Hero() {
  return (
    <section id="top" className="relative overflow-hidden pt-32 pb-20 sm:pt-40">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <div className="absolute inset-0 bg-[radial-gradient(50%_45%_at_50%_0%,rgb(109_90_230/0.22),transparent_75%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgb(255_255_255/0.025)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.025)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(70%_60%_at_50%_20%,black,transparent)]" />
      </div>
      <div className="mx-auto max-w-6xl px-5 text-center">
        <p className="mx-auto inline-flex animate-fade-up items-center gap-2 rounded-full border border-line-strong bg-surface/70 px-3 py-1 text-xs text-ink-2">
          <Sparkles className="size-3.5 text-brand-300" aria-hidden />
          Skill-matched teams for real projects
        </p>
        <h1 className="mx-auto mt-6 max-w-3xl animate-fade-up text-[2.6rem] leading-[1.05] font-semibold tracking-[-0.035em] [animation-delay:60ms] sm:text-6xl lg:text-[4.25rem]">
          Bridge skills.
          <br />
          <span className="bg-gradient-to-r from-brand-200 via-brand-300 to-brand-400 bg-clip-text text-transparent">Build together.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl animate-fade-up text-lg leading-relaxed text-ink-2 [animation-delay:120ms]">
          SkillBridge matches people to projects by the skills they actually have, then gives the team one place to plan tasks, talk, share files and track progress.
        </p>
        <div className="mt-9 flex animate-fade-up flex-wrap justify-center gap-3 [animation-delay:180ms]">
          <ButtonLink to="/register" size="lg" icon={<ArrowRight className="size-4" />} className="flex-row-reverse">
            Get started free
          </ButtonLink>
          <a href="#how" className="inline-flex h-11 items-center rounded-lg border border-line-strong px-5 text-[15px] font-medium text-ink transition-colors hover:border-brand-300/60 hover:bg-white/[0.03]">
            See how it works
          </a>
        </div>
      </div>
      <div className="relative mx-auto mt-16 max-w-5xl animate-fade-up px-5 [animation-delay:260ms]">
        <div className="pointer-events-none absolute -inset-x-10 -top-10 bottom-0 -z-10 bg-[radial-gradient(50%_50%_at_50%_40%,rgb(109_90_230/0.18),transparent_70%)]" aria-hidden />
        <BrowserFrame src={screen('dashboard')} alt="SkillBridge dashboard with tasks, projects and invitations" priority />
        <div className="absolute -bottom-6 -left-2 hidden w-60 rounded-xl border border-line-strong bg-surface-2/95 p-4 shadow-(--shadow-pop) backdrop-blur md:block lg:-left-8" aria-hidden>
          <p className="label-eyebrow">Skill match</p>
          <div className="mt-2 flex items-end justify-between">
            <span className="text-2xl font-semibold">75%</span>
            <span className="text-xs text-ok">3 of 4 skills</span>
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div className="h-full w-3/4 rounded-full bg-brand-400" />
          </div>
        </div>
        <div className="absolute -right-2 -bottom-8 hidden items-center gap-3 rounded-xl border border-line-strong bg-surface-2/95 px-4 py-3 shadow-(--shadow-pop) backdrop-blur md:flex lg:-right-8" aria-hidden>
          <span className="grid size-8 place-items-center rounded-lg bg-ok/12 text-ok">
            <Radio className="size-4" />
          </span>
          <div>
            <p className="text-[13px] font-medium">Live updates</p>
            <p className="text-xs text-ink-3">Tasks, chat and alerts in real time</p>
          </div>
        </div>
      </div>
    </section>
  );
}

const FEATURES: { icon: ComponentType<{ className?: string }>; title: string; text: string }[] = [
  { icon: UserRoundSearch, title: 'Skill discovery', text: 'Profiles list skills with proficiency levels. Search people by skill, availability and interests.' },
  { icon: Target, title: 'Match scores you can read', text: 'Every project shows how many of its required skills you have, and exactly which are missing.' },
  { icon: Users, title: 'Team management', text: 'Leaders invite matched candidates, manage roles and hand over leadership when it is time.' },
  { icon: CheckSquare, title: 'Tasks and deadlines', text: 'A shared board with priorities, assignees and due dates, plus reminders before work is late.' },
  { icon: MessagesSquare, title: 'Project collaboration', text: 'Team chat with history, file sharing and notifications that arrive the moment things change.' },
  { icon: BarChart3, title: 'Progress tracking', text: 'Completion, overdue work, skill coverage and per-member performance for every project.' },
];

function Features() {
  return (
    <section id="features" className="scroll-mt-20 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading eyebrow="Features" title="Everything a project team needs, from the first match to the final task" />
        <div className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="group bg-canvas p-7 transition-colors hover:bg-surface">
              <span className="grid size-10 place-items-center rounded-lg border border-brand-400/25 bg-brand-500/10 text-brand-300 transition-transform group-hover:-translate-y-0.5">
                <f.icon className="size-5" />
              </span>
              <h3 className="mt-5 text-base font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-3">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { icon: Layers, title: 'Show what you can do', text: 'Create an account and add your skills, level, availability and interests.' },
  { icon: Compass, title: 'Discover and join', text: 'Browse projects ranked by your match, or get invited by a leader who needs your skills.' },
  { icon: FolderKanban, title: 'Collaborate and ship', text: 'Pick up tasks, chat with the team, share files and watch progress move.' },
];

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 border-y border-line bg-surface/40 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading eyebrow="How it works" title="From profile to shipped project in three steps" />
        <ol className="relative mt-16 grid gap-10 md:grid-cols-3 md:gap-8">
          <div className="absolute top-6 right-[16%] left-[16%] hidden h-px bg-gradient-to-r from-transparent via-brand-400/50 to-transparent md:block" aria-hidden />
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative text-center">
              <span className="relative mx-auto grid size-12 place-items-center rounded-full border border-brand-400/40 bg-canvas text-brand-200 shadow-[0_0_0_6px_var(--color-canvas)]">
                <s.icon className="size-5" />
              </span>
              <p className="mt-5 text-xs font-semibold text-brand-300">Step {i + 1}</p>
              <h3 className="mt-1.5 text-lg font-semibold">{s.title}</h3>
              <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-ink-3">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const PREVIEWS = [
  { key: 'dashboard', label: 'Dashboard', text: 'Your tasks, deadlines, projects and invitations at a glance.' },
  { key: 'board', label: 'Task board', text: 'Plan work by status with priorities, assignees and deadlines.' },
  { key: 'analytics', label: 'Analytics', text: 'Progress, skill coverage and team performance for leaders.' },
  { key: 'chat', label: 'Team chat', text: 'Real-time project conversations with full history.' },
];

function Preview() {
  const [active, setActive] = useState(PREVIEWS[0].key);
  const current = PREVIEWS.find((p) => p.key === active)!;
  return (
    <section className="py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading eyebrow="Platform preview" title="A workspace that stays out of your way" text="These are real screens from SkillBridge, not mockups." />
        <div className="mt-12 flex flex-wrap justify-center gap-2" role="tablist" aria-label="Screens">
          {PREVIEWS.map((p) => (
            <button
              key={p.key}
              role="tab"
              aria-selected={active === p.key}
              onClick={() => setActive(p.key)}
              className={cn(
                'h-9 rounded-full border px-4 text-sm font-medium transition-colors',
                active === p.key ? 'border-brand-400/60 bg-brand-500/15 text-ink' : 'border-line text-ink-3 hover:text-ink-2'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <p className="mt-4 text-center text-sm text-ink-3">{current.text}</p>
        <BrowserFrame key={active} src={screen(active)} alt={`SkillBridge ${current.label.toLowerCase()}`} className="mx-auto mt-8 max-w-5xl animate-fade-in" />
      </div>
    </section>
  );
}

const ROLES = [
  { icon: GraduationCap, title: 'Members', text: 'Find projects that fit your skills, join through invitations, and own your tasks.' },
  { icon: Crown, title: 'Project leaders', text: 'Describe the skills you need, invite the best matches and keep the team on track.' },
  { icon: ShieldCheck, title: 'Admins', text: 'Watch platform health, manage users and roles, and curate the skill catalogue.' },
];

function Why() {
  return (
    <section id="about" className="scroll-mt-20 border-t border-line py-24 sm:py-32">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <SectionHeading
            center={false}
            eyebrow="Why SkillBridge"
            title="Teams formed on skills, not on who happens to know whom"
            text="Most student and side projects stall because the team is missing a skill nobody noticed. SkillBridge makes required skills explicit, shows who covers them, and keeps the work visible to everyone."
          />
          <BridgeGraphic className="mt-10 w-full max-w-md opacity-90" />
        </div>
        <div className="space-y-3">
          {ROLES.map((r) => (
            <div key={r.title} className="card flex gap-4 p-5 transition-colors hover:border-line-strong">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-500/12 text-brand-300">
                <r.icon className="size-5" />
              </span>
              <div>
                <h3 className="font-semibold">{r.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-3">{r.text}</p>
              </div>
            </div>
          ))}
          <div className="grid grid-cols-3 gap-3 pt-2 text-center">
            {[
              ['Role-based', 'access on every action'],
              ['Real-time', 'chat and notifications'],
              ['Explainable', 'skill match scores'],
            ].map(([a, b]) => (
              <div key={a} className="rounded-xl border border-line px-3 py-4">
                <p className="text-sm font-semibold text-brand-200">{a}</p>
                <p className="mt-1 text-xs text-ink-3">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="px-5 pb-24">
      <div className="relative mx-auto max-w-5xl overflow-hidden rounded-2xl border border-brand-400/25 bg-surface px-6 py-16 text-center sm:px-12">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_50%_0%,rgb(109_90_230/0.25),transparent_70%)]" aria-hidden />
        <h2 className="relative text-3xl font-semibold tracking-tight sm:text-4xl">Your next team is a few skills away.</h2>
        <p className="relative mx-auto mt-4 max-w-lg text-ink-2">Create a free account, add your skills and see which projects need you today.</p>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/register" size="lg">
            Create your account
          </ButtonLink>
          <ButtonLink to="/login" size="lg" variant="outline">
            I already have one
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-ink-3">Skill-based team building and project collaboration.</p>
        </div>
        <div>
          <p className="label-eyebrow">Product</p>
          <ul className="mt-3 space-y-2 text-sm text-ink-2">
            <li><a href="#features" className="hover:text-ink">Features</a></li>
            <li><a href="#how" className="hover:text-ink">How it works</a></li>
            <li><a href="#about" className="hover:text-ink">About</a></li>
          </ul>
        </div>
        <div>
          <p className="label-eyebrow">Account</p>
          <ul className="mt-3 space-y-2 text-sm text-ink-2">
            <li><Link to="/login" className="hover:text-ink">Log in</Link></li>
            <li><Link to="/register" className="hover:text-ink">Create account</Link></li>
            <li><Link to="/dashboard" className="hover:text-ink">Dashboard</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-ink-3">© {new Date().getFullYear()} SkillBridge. All rights reserved.</div>
    </footer>
  );
}

export default function LandingPage() {
  return (
    <div className="scroll-smooth">
      <Navbar />
      <main>
        <Hero />
        <Features />
        <HowItWorks />
        <Preview />
        <Why />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
