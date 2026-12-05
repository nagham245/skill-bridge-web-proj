import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  CheckSquare,
  Compass,
  CornerDownLeft,
  FolderKanban,
  LayoutDashboard,
  Mail,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  UserRound,
  Users,
} from 'lucide-react';
import { searchApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { useUser } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useDebounced } from '@/lib/useDebounced';
import { PROJECT_STATUS_LABEL, ROLE_LABEL, TASK_STATUS_LABEL } from '@/lib/labels';
import { Avatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Feedback';
import { cn } from '@/components/ui/cn';

interface Item {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon?: ComponentType<{ className?: string }>;
  avatar?: { id: number; name: string };
  run: () => void;
}

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** Global search and quick actions, opened with Ctrl+K / ⌘K. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const user = useUser();
  const { theme, toggle } = useTheme();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const term = useDebounced(q.trim(), 200);

  const { data, isFetching } = useQuery({
    queryKey: qk.search(term),
    queryFn: ({ signal }) => searchApi.all(term, signal),
    enabled: open && term.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });

  useEffect(() => {
    if (!open) return;
    setQ('');
    setActive(0);
    const previous = document.activeElement as HTMLElement | null;
    requestAnimationFrame(() => input.current?.focus());
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open]);

  const go = (to: string) => () => {
    onClose();
    navigate(to);
  };

  const items = useMemo<Item[]>(() => {
    const canCreate = user.role === 'LEADER' || user.role === 'ADMIN';
    const actions: Item[] = [
      ...(canCreate ? [{ id: 'a-new', group: 'Quick actions', label: 'Create a project', icon: Plus, run: go('/projects/new') }] : []),
      { id: 'a-dash', group: 'Quick actions', label: 'Go to dashboard', icon: LayoutDashboard, run: go('/dashboard') },
      { id: 'a-explore', group: 'Quick actions', label: 'Explore projects', icon: Compass, run: go('/projects') },
      { id: 'a-mine', group: 'Quick actions', label: 'My projects', icon: FolderKanban, run: go('/projects/mine') },
      { id: 'a-tasks', group: 'Quick actions', label: 'My tasks', icon: CheckSquare, run: go('/tasks') },
      { id: 'a-people', group: 'Quick actions', label: 'Find people', icon: Users, run: go('/people') },
      { id: 'a-inv', group: 'Quick actions', label: 'Invitations and join requests', icon: Mail, run: go('/invitations') },
      { id: 'a-skills', group: 'Quick actions', label: 'Edit my skills', icon: Sparkles, run: go('/profile/edit') },
      { id: 'a-settings', group: 'Quick actions', label: 'Settings', icon: Settings, run: go('/settings') },
      {
        id: 'a-theme',
        group: 'Quick actions',
        label: theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => toggle(),
      },
    ];
    const needle = q.trim().toLowerCase();
    const shownActions = needle ? actions.filter((a) => a.label.toLowerCase().includes(needle)).slice(0, 4) : actions;
    if (!needle || !data) return shownActions;

    return [
      ...data.projects.map((p) => ({
        id: `p-${p.id}`,
        group: 'Projects',
        label: p.title,
        hint: [p.category, PROJECT_STATUS_LABEL[p.status]].filter(Boolean).join(' · '),
        icon: FolderKanban,
        run: go(`/projects/${p.id}`),
      })),
      ...data.users.map((u) => ({
        id: `u-${u.id}`,
        group: 'People',
        label: u.name,
        hint: u.skills.length ? u.skills.join(', ') : ROLE_LABEL[u.role],
        avatar: { id: u.id, name: u.name },
        run: go(u.id === user.id ? '/profile' : `/users/${u.id}`),
      })),
      ...data.tasks.map((t) => ({
        id: `t-${t.id}`,
        group: 'Tasks',
        label: t.title,
        hint: `${t.project.title} · ${TASK_STATUS_LABEL[t.status]}`,
        icon: CheckSquare,
        run: go(`/projects/${t.project.id}/tasks/${t.id}`),
      })),
      ...shownActions,
    ];
  }, [q, data, user, theme]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setActive(0), [items.length, term]);
  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      items[active]?.run();
    }
  };

  const searching = term.length > 0 && isFetching && !data;
  const noResults = q.trim() && data && items.length === 0;
  let lastGroup = '';

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-[12vh]" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 animate-fade-in bg-scrim backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label="Search SkillBridge" className="relative w-full max-w-xl animate-scale-in overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-(--shadow-pop)">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-4.5 shrink-0 text-ink-3" aria-hidden />
          <input
            ref={input}
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search projects, people, tasks…"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-results"
            aria-activedescendant={items[active] ? `cmd-${items[active].id}` : undefined}
            className="h-13 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-3"
          />
          {isFetching && <Spinner className="size-4" />}
          <kbd className="hidden rounded-md border border-line px-1.5 py-0.5 text-[11px] text-ink-3 sm:block">Esc</kbd>
        </div>
        <div ref={list} id="command-results" role="listbox" className="max-h-[min(60vh,420px)] overflow-y-auto p-2">
          {searching ? (
            <p className="px-3 py-6 text-center text-sm text-ink-3">Searching…</p>
          ) : noResults ? (
            <p className="px-3 py-8 text-center text-sm text-ink-3">No results for “{q.trim()}”</p>
          ) : (
            items.map((item, i) => {
              const header = item.group !== lastGroup ? item.group : null;
              lastGroup = item.group;
              const Icon = item.icon;
              return (
                <div key={item.id}>
                  {header && <p className="label-eyebrow px-3 pt-2.5 pb-1.5">{header}</p>}
                  <button
                    id={`cmd-${item.id}`}
                    role="option"
                    aria-selected={i === active}
                    data-index={i}
                    onMouseMove={() => i !== active && setActive(i)}
                    onClick={item.run}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors',
                      i === active ? 'bg-brand-500/15 text-ink' : 'text-ink-2'
                    )}
                  >
                    {item.avatar ? (
                      <Avatar id={item.avatar.id} name={item.avatar.name} size="xs" />
                    ) : Icon ? (
                      <Icon className={cn('size-4 shrink-0', i === active ? 'text-brand-300' : 'text-ink-3')} />
                    ) : (
                      <UserRound className="size-4" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{item.label}</span>
                      {item.hint && <span className="block truncate text-xs text-ink-3">{item.hint}</span>}
                    </span>
                    {i === active && <CornerDownLeft className="size-3.5 shrink-0 text-ink-3" aria-hidden />}
                  </button>
                </div>
              );
            })
          )}
        </div>
        <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-[11px] text-ink-3">
          <span>↑↓ to move</span>
          <span>Enter to open</span>
          <span className="ml-auto">{isMac ? '⌘' : 'Ctrl'} K to toggle</span>
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Opens the palette with Ctrl+K / ⌘K (or "/" when not typing). */
export function useCommandPalette() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      const t = e.target as HTMLElement;
      const typing = t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName);
      if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return { open, setOpen };
}
