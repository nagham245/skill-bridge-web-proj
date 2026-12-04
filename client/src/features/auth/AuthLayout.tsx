import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { CheckCircle2 } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { BridgeGraphic } from '@/features/marketing/BridgeGraphic';

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_30%_20%,rgb(109_90_230/0.18),transparent_70%)]" aria-hidden />
        <Link to="/" className="relative w-fit" aria-label="SkillBridge home">
          <Logo />
        </Link>
        <div className="relative">
          <BridgeGraphic className="mb-10 w-full max-w-md" />
          <h2 className="max-w-md text-3xl leading-tight font-semibold tracking-tight">Find the people your project is missing.</h2>
          <ul className="mt-6 space-y-3 text-sm text-ink-2">
            {['Match projects to the skills you already have', 'Invite teammates and plan work on one board', 'Chat, files and progress in a single workspace'].map((t) => (
              <li key={t} className="flex items-center gap-2.5">
                <CheckCircle2 className="size-4 text-brand-300" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-ink-3">© {new Date().getFullYear()} SkillBridge</p>
      </aside>
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <Link to="/" className="mb-10 w-fit lg:hidden" aria-label="SkillBridge home">
          <Logo />
        </Link>
        <div className="m-auto w-full max-w-sm animate-fade-up">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-ink-3">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-6 text-center text-sm text-ink-3">{footer}</div>
        </div>
      </main>
    </div>
  );
}
