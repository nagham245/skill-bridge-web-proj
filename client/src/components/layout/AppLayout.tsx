import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  CheckSquare,
  Compass,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu as MenuIcon,
  MessagesSquare,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Tags,
  User,
  Users,
  X,
  Crown,
} from 'lucide-react';
import { Logo, LogoMark } from '@/components/brand/Logo';
import { Avatar } from '@/components/ui/Avatar';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { IconButton } from '@/components/ui/Button';
import { cn } from '@/components/ui/cn';
import { useAuth, useUser } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { analyticsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { ROLE_LABEL } from '@/lib/labels';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { usePresence } from '@/lib/motion';
import { ThemeToggle } from '@/components/ThemeToggle';
import { CommandPalette, isMac, useCommandPalette } from '@/components/CommandPalette';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  end?: boolean;
  badge?: number;
}

function useNavSections() {
  const user = useUser();
  const { data } = useQuery({ queryKey: qk.dashboard, queryFn: analyticsApi.me, staleTime: 30_000 });
  const leads = (data?.projects.leading ?? 0) > 0;

  const sections: { title?: string; items: NavItem[] }[] = [
    {
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/projects', label: 'Explore projects', icon: Compass, end: true },
        { to: '/projects/mine', label: 'My projects', icon: FolderKanban },
        { to: '/tasks', label: 'My tasks', icon: CheckSquare },
        { to: '/messages', label: 'Messages', icon: MessagesSquare },
        { to: '/people', label: 'People', icon: Users },
        { to: '/invitations', label: 'Invitations', icon: Mail, badge: data?.pendingInvitations },
      ],
    },
  ];
  if (user.role === 'LEADER' || user.role === 'ADMIN' || leads) {
    sections.push({ title: 'Leading', items: [{ to: '/leader', label: 'Leader dashboard', icon: Crown }] });
  }
  if (user.role === 'ADMIN') {
    sections.push({
      title: 'Admin',
      items: [
        { to: '/admin', label: 'Platform overview', icon: BarChart3, end: true },
        { to: '/admin/users', label: 'Users', icon: Shield },
        { to: '/admin/projects', label: 'Projects', icon: FolderKanban },
        { to: '/admin/skills', label: 'Skill catalogue', icon: Tags },
      ],
    });
  }
  return sections;
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const sections = useNavSections();
  const user = useUser();
  const canCreate = user.role === 'LEADER' || user.role === 'ADMIN';
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-6">
        <Link to="/dashboard" onClick={onNavigate} aria-label="SkillBridge dashboard">
          <Logo />
        </Link>
      </div>
      {canCreate && (
        <div className="px-4 pt-2">
          <Link
            to="/projects/new"
            onClick={onNavigate}
            className="flex h-10 items-center justify-center gap-2 rounded-xl bg-brand-500 text-sm font-medium text-on-brand shadow-[0_8px_24px_-10px_rgb(67_102_241/0.8)] transition-[background-color,transform] hover:bg-brand-600 active:scale-[0.98]"
          >
            <Plus className="size-4" aria-hidden />
            New project
          </Link>
        </div>
      )}
      <nav className="flex-1 space-y-6 overflow-y-auto px-4 pt-5 pb-4" aria-label="Main">
        {sections.map((section, i) => (
          <div key={section.title ?? i}>
            {section.title && <p className="label-eyebrow mb-2 px-3">{section.title}</p>}
            <ul className="space-y-1">
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group flex h-10 items-center gap-3 rounded-xl px-3 text-[13.5px] font-medium transition-colors',
                        isActive ? 'bg-brand-500/15 text-ink shadow-[inset_0_0_0_1px_rgb(67_102_241/0.25)]' : 'text-ink-2 hover:bg-white/[0.04] hover:text-ink'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className={cn('size-[18px] transition-colors', isActive ? 'text-brand-300' : 'text-ink-3 group-hover:text-ink-2')} />
                        <span className="flex-1 truncate">{item.label}</span>
                        {!!item.badge && (
                          <span className="min-w-5 rounded-full bg-brand-500 px-1.5 text-center text-[11px] leading-5 font-semibold text-on-brand tabular-nums">
                            {item.badge > 99 ? '99+' : item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="p-4">
        <Link
          to="/profile"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2/60 p-3 transition-colors hover:border-line-strong"
        >
          <Avatar id={user.id} name={user.name} size="sm" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[13px] font-medium">{user.name}</span>
            <span className="block text-[11px] text-ink-3">{ROLE_LABEL[user.role]}</span>
          </span>
        </Link>
      </div>
    </div>
  );
}

function Topbar({ onMenu, onSearch }: { onMenu: () => void; onSearch: () => void }) {
  const user = useUser();
  const { logout } = useAuth();
  const { status } = useSocket();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 bg-canvas/80 px-4 backdrop-blur-md sm:px-6">
      <IconButton label="Open navigation" className="lg:hidden" onClick={onMenu}>
        <MenuIcon className="size-5" />
      </IconButton>
      <Link to="/dashboard" className="lg:hidden" aria-label="SkillBridge dashboard">
        <LogoMark className="size-7" />
      </Link>
      <button
        type="button"
        onClick={onSearch}
        aria-label="Open search"
        aria-keyshortcuts="Control+K Meta+K"
        className="group relative hidden h-10 max-w-md flex-1 items-center gap-2.5 rounded-xl border border-transparent bg-surface px-3 text-left text-sm text-ink-3 transition-colors hover:border-line-strong sm:flex"
      >
        <Search className="size-4" aria-hidden />
        <span className="flex-1 truncate">Search projects, people, tasks…</span>
        <kbd className="rounded-md border border-line px-1.5 py-0.5 text-[11px] font-medium text-ink-3 transition-colors group-hover:text-ink-2">{isMac ? '⌘' : 'Ctrl'} K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-1.5">
        <IconButton label="Search" className="sm:hidden" onClick={onSearch}>
          <Search className="size-5" />
        </IconButton>
        <span
          className={cn('mr-2 hidden items-center gap-1.5 text-xs text-ink-3 md:flex')}
          title={status === 'connected' ? 'Live updates are on' : 'Live updates are reconnecting'}
        >
          <span className={cn('size-1.5 rounded-full', status === 'connected' ? 'bg-ok' : 'bg-warn')} aria-hidden />
          {status === 'connected' ? 'Live' : 'Reconnecting'}
        </span>
        <ThemeToggle />
        <NotificationBell />
        <Menu
          trigger={({ toggle, open }) => (
            <button
              onClick={toggle}
              aria-expanded={open}
              aria-haspopup="menu"
              aria-label={`${user.name}, account menu`}
              className="ml-1 flex items-center rounded-full p-1 transition-colors hover:bg-white/[0.04]"
            >
              <Avatar id={user.id} name={user.name} size="sm" />
            </button>
          )}
        >
          {(close) => (
            <>
              <div className="border-b border-line px-2.5 pt-1.5 pb-2.5">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-ink-3">{user.email}</p>
              </div>
              <div className="pt-1.5">
                <MenuItem icon={<User className="size-4" />} onClick={() => (close(), navigate('/profile'))}>
                  Profile
                </MenuItem>
                <MenuItem icon={<Sparkles className="size-4" />} onClick={() => (close(), navigate('/profile/edit'))}>
                  Edit profile & skills
                </MenuItem>
                <MenuItem icon={<Settings className="size-4" />} onClick={() => (close(), navigate('/settings'))}>
                  Settings
                </MenuItem>
                <MenuItem
                  danger
                  icon={<LogOut className="size-4" />}
                  onClick={async () => {
                    close();
                    await logout();
                    navigate('/login');
                  }}
                >
                  Sign out
                </MenuItem>
              </div>
            </>
          )}
        </Menu>
      </div>
    </header>
  );
}

export function AppLayout() {
  const [open, setOpen] = useState(false);
  const drawer = usePresence(open, 200);
  const palette = useCommandPalette();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const section = location.pathname.split('/')[1];
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  // Soft fade when moving between areas of the app. Uses the Web Animations API so the page is not remounted.
  useEffect(() => {
    const el = mainRef.current;
    if (!el || !el.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
  }, [section]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="min-h-dvh lg:pl-64">
      <a href="#main" className="sr-only z-50 rounded bg-brand-500 px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-line/70 bg-surface/70 lg:block">
        <Sidebar />
      </aside>
      {drawer.mounted && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className={cn('absolute inset-0 bg-scrim backdrop-blur-[2px]', drawer.closing ? 'animate-fade-out' : 'animate-fade-in')} onClick={() => setOpen(false)} aria-hidden />
          <aside
            className={cn('relative h-full w-72 max-w-[85vw] border-r border-line bg-surface shadow-(--shadow-pop)', drawer.closing ? 'animate-slide-out-left' : 'animate-slide-in-left')}
            aria-label="Navigation"
          >
            <IconButton label="Close navigation" className="absolute top-3.5 right-3" onClick={() => setOpen(false)}>
              <X className="size-5" />
            </IconButton>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <Topbar onMenu={() => setOpen(true)} onSearch={() => palette.setOpen(true)} />
      <CommandPalette open={palette.open} onClose={() => palette.setOpen(false)} />
      <main ref={mainRef} id="main" className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
