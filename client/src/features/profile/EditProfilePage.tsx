import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Plus, Trash2, X } from 'lucide-react';
import { usersApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { errorMessage } from '@/api/client';
import { applyServerErrors } from '@/lib/forms';
import { Card, CardHeader, PageHeader } from '@/components/ui/Layout';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Form';
import { Callout, ErrorState, PageLoader } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { SkillPicker, useSkills } from '@/components/SkillPicker';
import { AVAILABILITIES, AVAILABILITY_LABEL, PROFICIENCIES, PROFICIENCY_LABEL } from '@/lib/labels';
import type { OwnUser, Proficiency } from '@/lib/types';

// Mirrors the backend: name 2-100, bio <= 500, up to 15 interests of <= 40 chars.
const schema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters').max(100, 'At most 100 characters'),
  bio: z.string().max(500, 'At most 500 characters'),
  availability: z.string(),
  interests: z.array(z.string().max(40)).max(15, 'At most 15 interests'),
});
type Values = z.infer<typeof schema>;

export default function EditProfilePage() {
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.profile, queryFn: usersApi.me });
  const [params] = useSearchParams();
  if (isPending) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <>
      <Link to="/profile" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink">
        <ArrowLeft className="size-4" /> Profile
      </Link>
      <PageHeader title="Edit profile" description="Leaders use your skills and availability to find you." />
      {params.get('welcome') && (
        <Callout tone="ok" className="mb-6" title="Welcome to SkillBridge">
          Start by adding your skills. Every project then shows how well you match.
        </Callout>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <ProfileForm user={data} />
        <SkillsManager user={data} />
      </div>
    </>
  );
}

function ProfileForm({ user }: { user: OwnUser }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const [interest, setInterest] = useState('');
  const { register, handleSubmit, setError, setValue, watch, reset, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: user.name, bio: user.bio ?? '', availability: user.availability ?? '', interests: user.interests },
  });
  const interests = watch('interests');
  const bio = watch('bio');

  const addInterest = () => {
    const v = interest.trim().toLowerCase().replace(/^#/, '');
    if (!v) return;
    if (v.length > 40) return toast.error('Interests can be at most 40 characters');
    if (!interests.includes(v)) setValue('interests', [...interests, v], { shouldDirty: true, shouldValidate: true });
    setInterest('');
  };

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    try {
      const saved = await usersApi.update({ name: v.name, bio: v.bio.trim() ? v.bio : null, availability: (v.availability || null) as OwnUser['availability'], interests: v.interests });
      qc.setQueryData(qk.profile, saved);
      qc.invalidateQueries({ queryKey: qk.me });
      reset({ name: saved.name, bio: saved.bio ?? '', availability: saved.availability ?? '', interests: saved.interests });
      toast.success('Profile saved');
    } catch (err) {
      setFormError(applyServerErrors(err, setError, ['name', 'bio', 'availability', 'interests']));
    }
  });

  return (
    <Card>
      <CardHeader title="Personal info" />
      <form onSubmit={onSubmit} noValidate className="space-y-4 px-5 pb-5">
        {formError && <Callout tone="danger">{formError}</Callout>}
        <Field label="Full name" required error={formState.errors.name?.message}>
          {(p) => <Input {...p} autoComplete="name" {...register('name')} />}
        </Field>
        <Field label="Email" hint="Email cannot be changed.">
          {(p) => <Input {...p} value={user.email} disabled readOnly />}
        </Field>
        <Field label="Bio" hint={`${bio.length}/500`} error={formState.errors.bio?.message}>
          {(p) => <Textarea {...p} rows={4} maxLength={500} placeholder="What you work on and what you want to learn" {...register('bio')} />}
        </Field>
        <Field label="Availability">
          {(p) => (
            <Select {...p} {...register('availability')}>
              <option value="">Not set</option>
              {AVAILABILITIES.map((a) => (
                <option key={a} value={a}>
                  {AVAILABILITY_LABEL[a]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Interests" hint="Press Enter to add. Up to 15." error={formState.errors.interests?.message}>
          {(p) => (
            <div>
              <div className="flex gap-2">
                <Input
                  {...p}
                  value={interest}
                  onChange={(e) => setInterest(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      addInterest();
                    }
                  }}
                  placeholder="e.g. ai, education"
                  disabled={interests.length >= 15}
                />
                <Button variant="secondary" onClick={addInterest} disabled={!interest.trim() || interests.length >= 15}>
                  Add
                </Button>
              </div>
              {interests.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {interests.map((i) => (
                    <span key={i} className="inline-flex items-center gap-1 rounded-md border border-line-strong bg-white/[0.03] py-0.5 pr-1 pl-2 text-xs">
                      #{i}
                      <button type="button" aria-label={`Remove ${i}`} className="rounded p-0.5 text-ink-3 hover:text-ink" onClick={() => setValue('interests', interests.filter((x) => x !== i), { shouldDirty: true })}>
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </Field>
        <div className="flex justify-end pt-1">
          <Button type="submit" loading={formState.isSubmitting} disabled={!formState.isDirty}>
            Save profile
          </Button>
        </div>
      </form>
    </Card>
  );
}

function SkillsManager({ user }: { user: OwnUser }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data: catalogue } = useSkills();
  const [newSkill, setNewSkill] = useState<number[]>([]);
  const [newLevel, setNewLevel] = useState<Proficiency>('BEGINNER');
  const [skills, setSkills] = useState(user.skills);
  useEffect(() => {
    setSkills(user.skills);
  }, [user.skills]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: qk.profile });
    qc.invalidateQueries({ queryKey: qk.projects() }); // match scores change
  };
  const set = useMutation({
    mutationFn: ({ skillId, level }: { skillId: number; level: Proficiency }) => usersApi.setSkill(skillId, level),
    onSuccess: (_, { skillId, level }) => {
      const skill = catalogue?.find((s) => s.id === skillId);
      setSkills((list) => (list.some((s) => s.skill.id === skillId) ? list.map((s) => (s.skill.id === skillId ? { ...s, proficiency: level } : s)) : skill ? [...list, { skill, proficiency: level }] : list));
      refresh();
    },
    onError: (err) => toast.error('Could not save the skill', errorMessage(err)),
  });
  const remove = useMutation({
    mutationFn: (skillId: number) => usersApi.removeSkill(skillId),
    onSuccess: (_, skillId) => {
      setSkills((list) => list.filter((s) => s.skill.id !== skillId));
      refresh();
    },
    onError: (err) => toast.error('Could not remove the skill', errorMessage(err)),
  });

  return (
    <Card>
      <CardHeader title="Skills" description="Add skills and set how well you know each one. Changes save immediately." />
      <div className="px-5 pb-5">
        <div className="flex flex-wrap gap-2 rounded-lg border border-line bg-surface-2/50 p-3 sm:flex-nowrap">
          <SkillPicker single className="min-w-0 flex-1" placeholder="Choose a skill to add" value={newSkill} onChange={setNewSkill} exclude={skills.map((s) => s.skill.id)} />
          <Select aria-label="Proficiency" className="w-40" value={newLevel} onChange={(e) => setNewLevel(e.target.value as Proficiency)}>
            {PROFICIENCIES.map((p) => (
              <option key={p} value={p}>
                {PROFICIENCY_LABEL[p]}
              </option>
            ))}
          </Select>
          <Button
            icon={<Plus className="size-4" />}
            disabled={!newSkill.length}
            loading={set.isPending && set.variables?.skillId === newSkill[0]}
            onClick={() => set.mutate({ skillId: newSkill[0], level: newLevel }, { onSuccess: () => (setNewSkill([]), toast.success('Skill added')) })}
          >
            Add
          </Button>
        </div>
        {skills.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-3">No skills yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {skills.map((s) => (
              <li key={s.skill.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{s.skill.name}</p>
                  {s.skill.category && <p className="text-xs text-ink-3">{s.skill.category}</p>}
                </div>
                <Select aria-label={`Proficiency in ${s.skill.name}`} className="h-8 w-36 text-[13px]" value={s.proficiency} onChange={(e) => set.mutate({ skillId: s.skill.id, level: e.target.value as Proficiency })}>
                  {PROFICIENCIES.map((p) => (
                    <option key={p} value={p}>
                      {PROFICIENCY_LABEL[p]}
                    </option>
                  ))}
                </Select>
                <IconButton size="sm" label={`Remove ${s.skill.name}`} onClick={() => remove.mutate(s.skill.id)} disabled={remove.isPending && remove.variables === s.skill.id}>
                  <Trash2 className="size-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-ink-3">Missing a skill? Only admins can add skills to the catalogue.</p>
      </div>
    </Card>
  );
}
