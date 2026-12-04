import { useMemo, useRef, useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { skillsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import type { Skill } from '@/lib/types';
import { cn } from '@/components/ui/cn';

export function useSkills() {
  return useQuery({ queryKey: qk.skills, queryFn: () => skillsApi.list(), staleTime: 10 * 60_000 });
}

/** Searchable multi-select over the skill catalogue, grouped by category. */
export function SkillPicker({
  value,
  onChange,
  placeholder = 'Filter by skills',
  exclude = [],
  single,
  className,
  id,
}: {
  value: number[];
  onChange: (ids: number[]) => void;
  placeholder?: string;
  exclude?: number[];
  single?: boolean;
  className?: string;
  id?: string;
}) {
  const { data: skills = [], isPending } = useSkills();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const groups = useMemo(() => {
    const filtered = skills.filter((s) => !exclude.includes(s.id) && s.name.toLowerCase().includes(q.toLowerCase()));
    const map = new Map<string, Skill[]>();
    for (const s of filtered) {
      const k = s.category || 'Other';
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [skills, q, exclude]);

  const selected = skills.filter((s) => value.includes(s.id));
  const toggle = (sid: number) => {
    if (single) {
      onChange([sid]);
      setOpen(false);
      return;
    }
    onChange(value.includes(sid) ? value.filter((v) => v !== sid) : [...value, sid]);
  };

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        id={id}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="field flex min-h-9.5 items-center gap-1.5 py-1.5 text-left"
      >
        <span className="flex min-w-0 flex-1 flex-wrap gap-1">
          {selected.length === 0 && <span className="text-ink-3">{placeholder}</span>}
          {single
            ? selected[0]?.name
            : selected.map((s) => (
                <span key={s.id} className="inline-flex items-center gap-1 rounded bg-brand-500/15 px-1.5 py-0.5 text-xs text-brand-100">
                  {s.name}
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={`Remove ${s.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggle(s.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        toggle(s.id);
                      }
                    }}
                    className="rounded hover:text-white"
                  >
                    <X className="size-3" />
                  </span>
                </span>
              ))}
        </span>
        <ChevronDown className="size-4 shrink-0 text-ink-3" />
      </button>
      {open && (
        <div className="absolute z-30 mt-1.5 w-full min-w-64 animate-scale-in rounded-xl border border-line-strong bg-surface-2 shadow-(--shadow-pop)">
          <div className="relative border-b border-line p-2">
            <Search className="pointer-events-none absolute top-1/2 left-4.5 size-3.5 -translate-y-1/2 text-ink-3" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search skills" className="field h-8 pl-8 text-[13px]" aria-label="Search skills" />
          </div>
          <div role="listbox" aria-multiselectable={!single} className="max-h-64 overflow-y-auto p-1.5">
            {isPending && <p className="p-3 text-sm text-ink-3">Loading skills…</p>}
            {!isPending && groups.length === 0 && <p className="p-3 text-sm text-ink-3">No skills match.</p>}
            {groups.map(([cat, list]) => (
              <div key={cat} className="mb-1">
                <p className="label-eyebrow px-2 pt-2 pb-1">{cat}</p>
                {list.map((s) => {
                  const on = value.includes(s.id);
                  return (
                    <button
                      type="button"
                      role="option"
                      aria-selected={on}
                      key={s.id}
                      onClick={() => toggle(s.id)}
                      className={cn('flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-white/[0.05]', on ? 'text-ink' : 'text-ink-2')}
                    >
                      {s.name}
                      {on && <Check className="size-3.5 text-brand-300" />}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          {!single && value.length > 0 && (
            <div className="border-t border-line p-2 text-right">
              <button type="button" className="text-xs font-medium text-ink-3 hover:text-ink" onClick={() => onChange([])}>
                Clear selection
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
