import type { ReactNode } from 'react';
import { CalendarDays, Clock } from 'lucide-react';
import type { PublicUser } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui/Layout';
import { Avatar } from '@/components/ui/Avatar';
import { Badge, RoleBadge, SkillChip } from '@/components/ui/Badge';
import { AVAILABILITY_LABEL, PROFICIENCIES, PROFICIENCY_LABEL } from '@/lib/labels';
import { formatDate } from '@/lib/format';

/** Shared read-only profile layout for "my profile" and other members' profiles. */
export function ProfileView({ user, email, actions, empty }: { user: PublicUser; email?: string; actions?: ReactNode; empty?: ReactNode }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <Card className="h-fit p-6 text-center">
        <Avatar id={user.id} name={user.name} size="xl" className="mx-auto" />
        <h1 className="mt-4 text-xl font-semibold">{user.name}</h1>
        {email && <p className="mt-0.5 text-sm text-ink-3">{email}</p>}
        <div className="mt-3 flex justify-center">
          <RoleBadge role={user.role} />
        </div>
        <dl className="mt-6 space-y-3 border-t border-line pt-5 text-left text-sm">
          <div className="flex items-center gap-3">
            <Clock className="size-4 text-ink-3" />
            <dt className="sr-only">Availability</dt>
            <dd>{user.availability ? AVAILABILITY_LABEL[user.availability] : <span className="text-ink-3">Availability not set</span>}</dd>
          </div>
          <div className="flex items-center gap-3">
            <CalendarDays className="size-4 text-ink-3" />
            <dt className="sr-only">Member since</dt>
            <dd>Joined {formatDate(user.createdAt, { month: 'long', year: 'numeric' })}</dd>
          </div>
        </dl>
        {actions && <div className="mt-6 flex flex-col gap-2">{actions}</div>}
      </Card>
      <div className="space-y-6">
        <Card className="p-5">
          <h2 className="label-eyebrow">About</h2>
          <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line text-ink-2">{user.bio || <span className="text-ink-3">No bio yet.</span>}</p>
          {user.interests.length > 0 && (
            <>
              <h2 className="label-eyebrow mt-6">Interests</h2>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {user.interests.map((i) => (
                  <Badge key={i}>#{i}</Badge>
                ))}
              </div>
            </>
          )}
        </Card>
        <Card>
          <CardHeader title="Skills" description={`${user.skills.length} ${user.skills.length === 1 ? 'skill' : 'skills'}`} />
          <div className="px-5 pb-5">
            {user.skills.length === 0
              ? empty ?? <p className="text-sm text-ink-3">No skills listed.</p>
              : PROFICIENCIES.slice()
                  .reverse()
                  .map((level) => {
                    const list = user.skills.filter((s) => s.proficiency === level);
                    if (!list.length) return null;
                    return (
                      <div key={level} className="mb-4 last:mb-0">
                        <p className="mb-2 text-xs text-ink-3">{PROFICIENCY_LABEL[level]}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {list.map((s) => (
                            <SkillChip key={s.skill.id} name={s.skill.name} level={s.proficiency} />
                          ))}
                        </div>
                      </div>
                    );
                  })}
          </div>
        </Card>
      </div>
    </div>
  );
}
