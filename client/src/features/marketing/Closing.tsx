import { Link } from 'react-router';
import { ArrowRight, LogIn } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { ButtonLink } from '@/components/ui/Button';
import { Reveal } from '@/components/ui/Reveal';
import { useAuth } from '@/context/AuthContext';
import { GlowArc, StarField } from './Backdrop';

export function FinalCta() {
  const { user } = useAuth();
  return (
    <section className="px-5 pb-24 sm:pb-32">
      <Reveal className="mx-auto max-w-5xl">
        <div className="relative isolate overflow-hidden rounded-3xl border border-brand-400/20 bg-canvas px-6 pt-20 pb-16 text-center sm:px-12 sm:pt-28">
          <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
            <StarField count={30} seed={21} />
            <GlowArc className="top-[52%] aspect-[2/1] w-[260%] sm:top-[50%] sm:w-[150%]" />
          </div>
          <h2 className="mx-auto max-w-2xl text-3xl leading-tight font-semibold tracking-[-0.03em] text-balance sm:text-5xl">
            Your next team is a few <span className="font-serif font-normal text-brand-200 italic">skills</span> away.
          </h2>
          <p className="mx-auto mt-5 max-w-lg text-balance text-ink-2">Create a free account, add your skills and see which projects need you.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            {user ? (
              <ButtonLink to="/dashboard" size="lg" icon={<ArrowRight className="size-4" />} className="flex-row-reverse px-6">
                Open your dashboard
              </ButtonLink>
            ) : (
              <>
                <ButtonLink to="/register" size="lg" icon={<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />} className="group flex-row-reverse px-6">
                  Create your account
                </ButtonLink>
                <ButtonLink to="/login" size="lg" variant="outline" icon={<LogIn className="size-4" />} className="bg-canvas/50 px-6 backdrop-blur">
                  I already have one
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '#features', label: 'Features' },
      { href: '#how', label: 'How it works' },
      { href: '#about', label: 'Why SkillBridge' },
    ],
  },
  {
    title: 'Workspace',
    links: [
      { to: '/dashboard', label: 'Dashboard' },
      { to: '/projects', label: 'Explore projects' },
      { to: '/tasks', label: 'My tasks' },
      { to: '/messages', label: 'Messages' },
    ],
  },
  {
    title: 'Account',
    links: [
      { to: '/login', label: 'Log in' },
      { to: '/register', label: 'Create account' },
      { to: '/settings', label: 'Settings' },
    ],
  },
];

const linkCls = 'text-ink-3 transition-colors hover:text-ink';

export function Footer() {
  return (
    <footer className="relative border-t border-white/[0.06]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-400/40 to-transparent" aria-hidden />
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-3">Skill-based team building and project collaboration, from the first invitation to the final task.</p>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="label-eyebrow">{c.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {c.links.map((l) => (
                <li key={l.label}>
                  {'href' in l ? (
                    <a href={l.href} className={linkCls}>
                      {l.label}
                    </a>
                  ) : (
                    <Link to={l.to} className={linkCls}>
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/[0.06]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 py-5 text-xs text-ink-3 sm:flex-row">
          <p>© {new Date().getFullYear()} SkillBridge. All rights reserved.</p>
          <a href="#top" className={linkCls}>
            Back to top ↑
          </a>
        </div>
      </div>
    </footer>
  );
}
