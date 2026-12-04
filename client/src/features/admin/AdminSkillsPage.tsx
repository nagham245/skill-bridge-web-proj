import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Tags } from 'lucide-react';
import { skillsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { applyServerErrors } from '@/lib/forms';
import { Card, CardHeader, PageHeader } from '@/components/ui/Layout';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Form';
import { Callout, EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { useSkills } from '@/components/SkillPicker';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(50, 'At most 50 characters'),
  category: z.string().trim().max(50, 'At most 50 characters'),
});
type Values = z.infer<typeof schema>;

export default function AdminSkillsPage() {
  const { data, isPending, error, refetch } = useSkills();
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, reset, setError, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '', category: '' } });

  const groups = useMemo(() => {
    const map = new Map<string, NonNullable<typeof data>>();
    for (const s of (data ?? []).filter((x) => x.name.toLowerCase().includes(search.toLowerCase()))) map.set(s.category || 'Uncategorised', [...(map.get(s.category || 'Uncategorised') ?? []), s]);
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [data, search]);
  const categories = useMemo(() => [...new Set((data ?? []).map((s) => s.category).filter(Boolean))] as string[], [data]);

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    try {
      const skill = await skillsApi.create({ name: v.name, category: v.category || undefined });
      qc.invalidateQueries({ queryKey: qk.skills });
      qc.invalidateQueries({ queryKey: qk.adminStats });
      toast.success(`${skill.name} added to the catalogue`);
      reset({ name: '', category: v.category });
    } catch (err) {
      setFormError(applyServerErrors(err, setError, ['name', 'category']));
    }
  });

  return (
    <>
      <PageHeader title="Skill catalogue" description="Skills that users add to their profiles and projects require." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title={`${data?.length ?? 0} skills`} action={
            <div className="relative w-52">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter" aria-label="Filter skills" className="field h-8.5 pl-9" />
            </div>
          } />
          <div className="px-5 pb-5">
            {isPending ? <SkeletonRows rows={4} /> : error ? <ErrorState error={error} onRetry={refetch} /> : groups.length === 0 ? <EmptyState icon={<Tags className="size-5" />} title="No skills" /> : (
              <div className="space-y-5">
                {groups.map(([cat, list]) => (
                  <div key={cat}>
                    <p className="label-eyebrow mb-2">{cat} · {list.length}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {list.map((s) => <Badge key={s.id} tone="brand" className="h-7 px-2.5 text-xs">{s.name}</Badge>)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
        <Card className="h-fit">
          <CardHeader title="Add a skill" />
          <form onSubmit={onSubmit} noValidate className="space-y-4 px-5 pb-5">
            {formError && <Callout tone="danger">{formError}</Callout>}
            <Field label="Name" required error={formState.errors.name?.message}>
              {(p) => <Input {...p} placeholder="e.g. TypeScript" {...register('name')} />}
            </Field>
            <Field label="Category" error={formState.errors.category?.message} hint="Pick an existing one to keep the catalogue tidy.">
              {(p) => (
                <>
                  <Input {...p} list="skill-categories" placeholder="e.g. Programming" {...register('category')} />
                  <datalist id="skill-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
                </>
              )}
            </Field>
            <Button type="submit" className="w-full" icon={<Plus className="size-4" />} loading={formState.isSubmitting}>Add skill</Button>
            <p className="text-xs text-ink-3">Skills cannot be renamed or deleted from the app; the API only supports adding them.</p>
          </form>
        </Card>
      </div>
    </>
  );
}
