import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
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
import { Logo } from '@/components/brand/Logo';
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
  const canCreate = user.role === 'LEADER' || user.role === 'ADMIN';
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
        { to: '/notifications', label: 'Notifications', icon: Bell, badge: data?.unreadNotifications },
      ],
    },
  ];
  if (canCreate || leads) {
    sections.push({
      title: 'Leading',
      items: [
        { to: '/leader', label: 'Leader dashboard', icon: Crown },
        ...(canCreate ? [{ to: '/projects/new', label: 'New project', icon: Plus }] : []),
      ],
    });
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
  sections.push({
    title: 'Account',
    items: [
      { to: '/profile', label: 'Profile', icon: User },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  });
  return sections;
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const sections = useNavSections();
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Link to="/dashboard" onClick={onNavigate} aria-label="SkillBridge dashboard">
          <Logo />
        </Link>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pt-2 pb-4" aria-label="Main">
        {sections.map((section, i) => (
          <div key={section.title ?? i}>
            {section.title && <p className="label-eyebrow mb-1.5 px-3">{section.title}</p>}
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex h-9 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium transition-colors',
                        isActive ? 'bg-brand-500/14 text-ink' : 'text-ink-2 hover:bg-white/[0.04] hover:text-ink'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r bg-brand-400" aria-hidden />}
                        <item.icon className={cn('size-[17px]', isActive ? 'text-brand-300' : 'text-ink-3 group-hover:text-ink-2')} />
                        <span className="flex-1 truncate">{item.label}</span>
                        {!!item.badge && (
                          <span className="min-w-5 rounded-full bg-brand-500 px-1.5 text-center text-[11px] leading-5 font-semibold text-white tabular-nums">
                            {item.badge > 99 ? '99+' : item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
              {section.title === 'Account' && (
                <li>
                  <button
                    onClick={async () => {
                      onNavigate?.();
                      await logout();
                      navigate('/login');
                    }}
                    className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium text-ink-2 transition-colors hover:bg-white/[0.04] hover:text-ink"
                  >
                    <LogOut className="size-[17px] text-ink-3" />
                    Sign out
                  </button>
                </li>
              )}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const user = useUser();
  const { logout } = useAuth();
  const { status } = useSocket();
  const navigate = useNavigate();
  const [q, setQ] = useState('');

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-md sm:px-6">
      <IconButton label="Open navigation" className="lg:hidden" onClick={onMenu}>
        <MenuIcon className="size-5" />
      </IconButton>
      <form
        role="search"
        className="relative hidden max-w-md flex-1 sm:block"
        onSubmit={(e) => {
          e.preventDefault();
          navigate(`/projects?search=${encodeURIComponent(q.trim())}`);
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          type="search"
          placeholder="Search projects…"
          aria-label="Search projects"
          className="field h-9 border-transparent bg-surface pl-9"
        />
      </form>
      <div className="ml-auto flex items-center gap-1.5">
        <span
          className={cn('mr-2 hidden items-center gap-1.5 text-xs text-ink-3 md:flex')}
          title={status === 'connected' ? 'Live updates are on' : 'Live updates are reconnecting'}
        >
          <span className={cn('size-1.5 rounded-full', status === 'connected' ? 'bg-ok' : 'bg-warn')} aria-hidden />
          {status === 'connected' ? 'Live' : 'Reconnecting'}
        </span>
        <NotificationBell />
        <Menu
          trigger={({ toggle, open }) => (
            <button
              onClick={toggle}
              aria-expanded={open}
              aria-haspopup="menu"
              className="ml-1 flex items-center gap-2.5 rounded-lg py-1 pr-2 pl-1 transition-colors hover:bg-white/[0.04]"
            >
              <Avatar id={user.id} name={user.name} size="sm" />
              <span className="hidden text-left leading-tight md:block">
                <span className="block max-w-36 truncate text-[13px] font-medium">{user.name}</span>
                <span className="block text-[11px] text-ink-3">{ROLE_LABEL[user.role]}</span>
              </span>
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
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-line bg-surface lg:block">
        <Sidebar />
      </aside>
      {drawer.mounted && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className={cn('absolute inset-0 bg-black/60 backdrop-blur-[2px]', drawer.closing ? 'animate-fade-out' : 'animate-fade-in')} onClick={() => setOpen(false)} aria-hidden />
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
      <Topbar onMenu={() => setOpen(true)} />
      <main ref={mainRef} id="main" className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
