import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { KeyRound, LogOut, Moon, Palette, Radio, Sun, UserRound } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { authApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { useAuth, useUser } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Card, CardHeader, PageHeader } from '@/components/ui/Layout';
import { Button, ButtonLink } from '@/components/ui/Button';
import { RoleBadge } from '@/components/ui/Badge';
import { Callout } from '@/components/ui/Feedback';
import { cn } from '@/components/ui/cn';
import { formatDate } from '@/lib/format';

export default function SettingsPage() {
  const user = useUser();
  const { logout } = useAuth();
  const { status } = useSocket();
  const navigate = useNavigate();
  const session = useQuery({ queryKey: [...qk.me, 'details'], queryFn: authApi.me });
  const { theme, setTheme } = useTheme();

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid max-w-4xl gap-6">
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><UserRound className="size-4 text-brand-300" /> Account</span>} action={<ButtonLink to="/profile/edit" size="sm" variant="secondary">Edit profile</ButtonLink>} />
          <dl className="grid gap-4 px-5 pb-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-ink-3">Name</dt>
              <dd className="mt-1">{user.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-3">Email</dt>
              <dd className="mt-1">{user.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-3">Platform role</dt>
              <dd className="mt-1">
                <RoleBadge role={user.role} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-3">Member since</dt>
              <dd className="mt-1">{session.data?.createdAt ? formatDate(session.data.createdAt) : '—'}</dd>
            </div>
          </dl>
          <div className="border-t border-line px-5 py-4 text-[13px] text-ink-3">
            {user.role === 'MEMBER'
              ? 'Members join projects through invitations or by asking to join a public project. To create your own projects you need the Leader role, which an admin can grant.'
              : user.role === 'LEADER'
                ? 'As a leader you can create projects and manage the teams of projects you lead.'
                : 'As an admin you can manage every project, all users and the skill catalogue.'}
          </div>
        </Card>

        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><Palette className="size-4 text-brand-300" /> Appearance</span>} />
          <div className="flex flex-wrap gap-3 px-5 pb-5" role="radiogroup" aria-label="Theme">
            {([
              { value: 'dark', label: 'Dark', Icon: Moon },
              { value: 'light', label: 'Light', Icon: Sun },
            ] as const).map(({ value, label, Icon }) => (
              <button
                key={value}
                role="radio"
                aria-checked={theme === value}
                onClick={() => setTheme(value)}
                className={cn(
                  'flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors',
                  theme === value ? 'border-brand-400 bg-brand-500/12 text-ink' : 'border-line text-ink-2 hover:border-line-strong hover:text-ink'
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><KeyRound className="size-4 text-brand-300" /> Sign-in & security</span>} />
          <div className="space-y-4 px-5 pb-5">
            <p className="text-sm text-ink-2">You are signed in with a secure, HTTP-only session cookie that lasts up to 7 days on this browser.</p>
            <Callout tone="info">Changing your email or password is not available in SkillBridge yet.</Callout>
            <Button
              variant="danger"
              icon={<LogOut className="size-4" />}
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              Sign out of this browser
            </Button>
          </div>
        </Card>

        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><Radio className="size-4 text-brand-300" /> Live updates</span>} />
          <div className="flex items-center gap-3 px-5 pb-5 text-sm">
            <span className={cn('size-2.5 rounded-full', status === 'connected' ? 'bg-ok' : 'bg-warn')} aria-hidden />
            {status === 'connected' ? 'Connected. Notifications, chat and task changes arrive in real time.' : 'Reconnecting. Pages still work; live updates resume when the connection returns.'}
          </div>
        </Card>
      </div>
    </>
  );
}
