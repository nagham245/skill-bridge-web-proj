import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, Users, X } from 'lucide-react';
import { usersApi, type PeopleQuery } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { PageHeader, Pagination } from '@/components/ui/Layout';
import { Select } from '@/components/ui/Form';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { RoleBadge, SkillChip } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { SkillPicker } from '@/components/SkillPicker';
import { AVAILABILITIES, AVAILABILITY_LABEL } from '@/lib/labels';
import { useDebounced } from '@/lib/useDebounced';
import type { Availability } from '@/lib/types';

export default function PeoplePage() {
  const [search, setSearch] = useState('');
  const [skills, setSkills] = useState<number[]>([]);
  const [availability, setAvailability] = useState<Availability | ''>('');
  const [interest, setInterest] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());
  const i = useDebounced(interest.trim());
  const query: PeopleQuery = { page, limit: 12, search: q || undefined, skills: skills.length ? skills.slice(0, 10).join(',') : undefined, availability: availability || undefined, interest: i || undefined };
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.people(query), queryFn: () => usersApi.list(query), placeholderData: keepPreviousData });
  const filtered = !!(q || skills.length || availability || i);

  return (
    <>
      <PageHeader title="People" description="Find teammates by skill, availability and interests." />
      <div className="card mb-6 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[1.3fr_1.5fr_1fr_1fr_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
          <input type="search" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} placeholder="Name or bio" aria-label="Search people" className="field h-9.5 pl-9" />
        </div>
        <SkillPicker value={skills} onChange={(v) => (setSkills(v.slice(0, 10)), setPage(1))} placeholder="Has all of these skills" />
        <Select aria-label="Availability" value={availability} onChange={(e) => (setAvailability(e.target.value as Availability | ''), setPage(1))}>
          <option value="">Any availability</option>
          {AVAILABILITIES.map((a) => (
            <option key={a} value={a}>
              {AVAILABILITY_LABEL[a]}
            </option>
          ))}
        </Select>
        <input value={interest} onChange={(e) => (setInterest(e.target.value), setPage(1))} placeholder="Interest, e.g. ai" aria-label="Interest" className="field h-9.5" />
        {filtered ? (
          <Button variant="ghost" icon={<X className="size-4" />} onClick={() => (setSearch(''), setSkills([]), setAvailability(''), setInterest(''), setPage(1))}>
            Clear
          </Button>
        ) : (
          <span className="hidden lg:block" />
        )}
      </div>
      {isPending ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, k) => (
            <Skeleton key={k} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState error={error} onRetry={refetch} />
        </div>
      ) : data.members.length === 0 ? (
        <div className="card">
          <EmptyState icon={<Users className="size-5" />} title={filtered ? 'Nobody matches these filters' : 'No one else here yet'} description={filtered ? 'Members must have all selected skills. Try fewer filters.' : undefined} />
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.members.map((u) => (
              <Link key={u.id} to={`/users/${u.id}`} className="card group flex flex-col p-5 transition-[border-color,transform] hover:-translate-y-0.5 hover:border-line-strong">
                <div className="flex items-center gap-3">
                  <Avatar id={u.id} name={u.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium group-hover:text-brand-100">{u.name}</p>
                    <p className="text-xs text-ink-3">{u.availability ? AVAILABILITY_LABEL[u.availability] : 'Availability not set'}</p>
                  </div>
                  <RoleBadge role={u.role} />
                </div>
                <p className="mt-3 line-clamp-2 min-h-10 text-sm text-ink-3">{u.bio || 'No bio yet.'}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {u.skills.slice(0, 5).map((s) => (
                    <SkillChip key={s.skill.id} name={s.skill.name} level={s.proficiency} />
                  ))}
                  {u.skills.length > 5 && <span className="self-center text-xs text-ink-3">+{u.skills.length - 5}</span>}
                  {u.skills.length === 0 && <span className="text-xs text-ink-3">No skills listed</span>}
                </div>
              </Link>
            ))}
          </div>
          <Pagination pagination={data.pagination} onPage={setPage} />
        </>
      )}
    </>
  );
}
