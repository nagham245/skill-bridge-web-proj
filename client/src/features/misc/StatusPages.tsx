import { Compass, ShieldAlert } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { Logo } from '@/components/brand/Logo';
import { useAuth } from '@/context/AuthContext';

function StatusPage({ icon, code, title, text }: { icon: React.ReactNode; code: string; title: string; text: string }) {
  const { user } = useAuth();
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <span className="grid size-14 place-items-center rounded-2xl border border-line-strong bg-surface text-brand-300">{icon}</span>
      <p className="mt-6 text-sm font-semibold text-brand-300">{code}</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 max-w-sm text-sm text-ink-3">{text}</p>
      <div className="mt-8 flex gap-2">
        <ButtonLink to={user ? '/dashboard' : '/'}>{user ? 'Go to dashboard' : 'Go home'}</ButtonLink>
      </div>
    </div>
  );
}

export function NotFoundPage({ standalone }: { standalone?: boolean }) {
  const page = <StatusPage icon={<Compass className="size-6" />} code="404" title="Page not found" text="The page you are looking for does not exist or has moved." />;
  if (!standalone) return page;
  return (
    <div className="min-h-dvh px-5 py-6">
      <Logo />
      {page}
    </div>
  );
}

export function ForbiddenPage() {
  return <StatusPage icon={<ShieldAlert className="size-6" />} code="403" title="You do not have access" text="This area is limited to a different role. If you think this is a mistake, contact a platform admin." />;
}
