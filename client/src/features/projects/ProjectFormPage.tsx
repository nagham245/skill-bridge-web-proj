import { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { projectsApi, type ProjectInput } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { applyServerErrors } from '@/lib/forms';
import { errorMessage } from '@/api/client';
import { Card, CardHeader, PageHeader } from '@/components/ui/Layout';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Form';
import { Callout, ErrorState, PageLoader } from '@/components/ui/Feedback';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import { SkillPicker } from '@/components/SkillPicker';
import { PROFICIENCIES, PROFICIENCY_LABEL, PROJECT_STATUSES, PROJECT_STATUS_LABEL } from '@/lib/labels';
import type { ProjectDetail } from '@/lib/types';

// Mirrors the backend: title 3-120, description 10-2000, category <= 50, up to 15 unique skills.
const schema = z.object({
  title: z.string().trim().min(3, 'At least 3 characters').max(120, 'At most 120 characters'),
  description: z.string().trim().min(10, 'At least 10 characters').max(2000, 'At most 2000 characters'),
  category: z.string().trim().max(50, 'At most 50 characters'),
  visibility: z.enum(['PUBLIC', 'PRIVATE']),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED']),
  skills: z
    .array(z.object({ skillId: z.number().int().positive('Choose a skill'), requiredLevel: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']) }))
    .max(15, 'At most 15 skills')
    .refine((list) => new Set(list.map((s) => s.skillId)).size === list.length, 'Each skill can only be listed once'),
});
type Values = z.infer<typeof schema>;

const toValues = (p?: ProjectDetail): Values => ({
  title: p?.title ?? '',
  description: p?.description ?? '',
  category: p?.category ?? '',
  visibility: p?.visibility ?? 'PUBLIC',
  status: p?.status ?? 'OPEN',
  skills: p?.skills.map((s) => ({ skillId: s.skill.id, requiredLevel: s.requiredLevel })) ?? [],
});

export default function ProjectFormPage() {
  const { id } = useParams();
  const projectId = id ? Number(id) : undefined;
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.project(projectId ?? 0), queryFn: () => projectsApi.get(projectId!), enabled: !!projectId });

  if (projectId) {
    if (isPending) return <PageLoader />;
    if (error) return <ErrorState error={error} onRetry={refetch} />;
    if (!data.viewer.canManage) return <ErrorState error={new Error('Only the project leader or an admin can edit this project.')} title="Access denied" />;
    return <ProjectForm project={data} />;
  }
  return <ProjectForm />;
}

function ProjectForm({ project }: { project?: ProjectDetail }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const editing = !!project;

  const { register, handleSubmit, control, setError, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(project) });
  const skills = useFieldArray({ control, name: 'skills' });

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    const body: ProjectInput = {
      title: v.title,
      description: v.description,
      category: v.category ? v.category : editing ? null : undefined,
      visibility: v.visibility,
      skills: v.skills,
      ...(editing && { status: v.status }),
    };
    try {
      const saved = editing ? await projectsApi.update(project.id, body) : await projectsApi.create(body);
      qc.invalidateQueries({ queryKey: qk.projects() });
      qc.invalidateQueries({ queryKey: ['project', saved.id] });
      qc.invalidateQueries({ queryKey: qk.dashboard });
      qc.invalidateQueries({ queryKey: qk.ledProjects });
      toast.success(editing ? 'Project updated' : 'Project created', editing ? undefined : 'Invite teammates from the Team tab.');
      navigate(`/projects/${saved.id}`);
    } catch (err) {
      setFormError(applyServerErrors(err, setError, ['title', 'description', 'category', 'visibility', 'status', 'skills']));
    }
  });

  const remove = useMutation({
    mutationFn: () => projectsApi.remove(project!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.projects() });
      qc.invalidateQueries({ queryKey: qk.dashboard });
      qc.invalidateQueries({ queryKey: qk.ledProjects });
      qc.removeQueries({ queryKey: ['project', project!.id] });
      toast.success('Project deleted');
      navigate('/projects/mine');
    },
    onError: (err) => toast.error('Could not delete the project', errorMessage(err)),
  });

  const usedIds = (i: number) => skills.fields.filter((_, j) => j !== i).map((f) => f.skillId);

  return (
    <>
      <Link to={editing ? `/projects/${project.id}` : '/projects'} className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink">
        <ArrowLeft className="size-4" /> {editing ? 'Back to project' : 'Back to projects'}
      </Link>
      <PageHeader title={editing ? 'Edit project' : 'New project'} description={editing ? project.title : 'Describe the project and the skills the team needs. You become its leader.'} />

      <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {formError && <Callout tone="danger">{formError}</Callout>}
          <Card className="space-y-5 p-5">
            <Field label="Title" required error={formState.errors.title?.message}>
              {(p) => <Input {...p} placeholder="What are you building?" {...register('title')} />}
            </Field>
            <Field label="Description" required hint="10 to 2000 characters. What it is, who it is for, and what success looks like." error={formState.errors.description?.message}>
              {(p) => <Textarea {...p} rows={6} {...register('description')} />}
            </Field>
            <Field label="Category" hint="For example AI, Web, Data, Mobile" error={formState.errors.category?.message}>
              {(p) => <Input {...p} {...register('category')} />}
            </Field>
          </Card>

          <Card>
            <CardHeader title="Required skills" description="Members are matched against these. Up to 15." />
            <div className="space-y-3 px-5 pb-5">
              {skills.fields.length === 0 && <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-sm text-ink-3">No skills yet. Add the skills this project needs.</p>}
              {skills.fields.map((f, i) => (
                <div key={f.id} className="flex flex-wrap items-start gap-2 sm:flex-nowrap">
                  <Controller
                    control={control}
                    name={`skills.${i}.skillId`}
                    render={({ field }) => (
                      <SkillPicker single className="min-w-0 flex-1" placeholder="Choose a skill" value={field.value ? [field.value] : []} onChange={(ids) => field.onChange(ids[0])} exclude={usedIds(i)} />
                    )}
                  />
                  <Select aria-label="Required level" className="w-40" {...register(`skills.${i}.requiredLevel`)}>
                    {PROFICIENCIES.map((p) => (
                      <option key={p} value={p}>
                        {PROFICIENCY_LABEL[p]}
                      </option>
                    ))}
                  </Select>
                  <IconButton label="Remove skill" onClick={() => skills.remove(i)}>
                    <Trash2 className="size-4" />
                  </IconButton>
                </div>
              ))}
              {(formState.errors.skills?.message || formState.errors.skills?.root?.message) && (
                <p className="text-xs text-[#ff8f9b]" role="alert">
                  {formState.errors.skills?.message || formState.errors.skills?.root?.message}
                </p>
              )}
              {Array.isArray(formState.errors.skills) && formState.errors.skills.some(Boolean) && (
                <p className="text-xs text-[#ff8f9b]" role="alert">
                  Choose a skill in every row or remove the empty ones.
                </p>
              )}
              <Button variant="secondary" size="sm" icon={<Plus className="size-4" />} disabled={skills.fields.length >= 15} onClick={() => skills.append({ skillId: 0, requiredLevel: 'BEGINNER' })}>
                Add skill
              </Button>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="space-y-5 p-5">
            <Field label="Visibility" hint="Private projects are only visible to their members and admins.">
              {(p) => (
                <Select {...p} {...register('visibility')}>
                  <option value="PUBLIC">Public</option>
                  <option value="PRIVATE">Private</option>
                </Select>
              )}
            </Field>
            {editing && (
              <Field label="Status" hint="Completed and archived projects cannot receive new invitations.">
                {(p) => (
                  <Select {...p} {...register('status')}>
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {PROJECT_STATUS_LABEL[s]}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            )}
            <Button type="submit" className="w-full" loading={formState.isSubmitting}>
              {editing ? 'Save changes' : 'Create project'}
            </Button>
          </Card>
          {editing && (
            <Card className="border-danger/25 p-5">
              <h2 className="text-sm font-semibold text-[#ff9aa5]">Delete project</h2>
              <p className="mt-1.5 text-[13px] text-ink-3">Removes its members, invitations, tasks, messages and files. This cannot be undone.</p>
              <Button variant="danger" size="sm" className="mt-4" icon={<Trash2 className="size-4" />} onClick={() => setConfirmDelete(true)}>
                Delete project
              </Button>
            </Card>
          )}
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate()}
        loading={remove.isPending}
        danger
        title={`Delete “${project?.title}”?`}
        description="Everything in this project is deleted for every member. This cannot be undone."
        confirmLabel="Delete project"
      />
    </>
  );
}
