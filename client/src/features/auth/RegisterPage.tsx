import { useState } from 'react';
import { Link } from 'react-router';
import { setPostAuthRedirect } from '@/routes/guards';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Crown, UserRound } from 'lucide-react';
import { authApi } from '@/api/endpoints';
import { useAuth } from '@/context/AuthContext';
import { applyServerErrors } from '@/lib/forms';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Form';
import { Callout } from '@/components/ui/Feedback';
import { cn } from '@/components/ui/cn';
import { AuthLayout } from './AuthLayout';

// Mirrors the backend rules: name 2-100, password 8-72, role MEMBER or LEADER.
const schema = z
  .object({
    name: z.string().trim().min(2, 'At least 2 characters').max(100, 'At most 100 characters'),
    email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email address'),
    password: z.string().min(8, 'At least 8 characters').max(72, 'At most 72 characters'),
    confirm: z.string(),
    role: z.enum(['MEMBER', 'LEADER']),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });
type Values = z.infer<typeof schema>;

const roles = [
  { value: 'MEMBER' as const, title: 'Member', text: 'Join projects that match your skills.', Icon: UserRound },
  { value: 'LEADER' as const, title: 'Project leader', text: 'Create projects and build a team.', Icon: Crown },
];

export default function RegisterPage() {
  const { setUser } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, watch, setValue, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'MEMBER' },
  });
  const role = watch('role');

  const onSubmit = handleSubmit(async ({ confirm: _c, ...values }) => {
    setFormError(null);
    try {
      const user = await authApi.register(values);
      setPostAuthRedirect('/profile/edit?welcome=1');
      setUser(user);
    } catch (err) {
      setFormError(applyServerErrors(err, setError, ['name', 'email', 'password', 'role']));
    }
  });

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes less than a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-300 hover:text-brand-200">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {formError && <Callout tone="danger">{formError}</Callout>}
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-ink-2">I want to</legend>
          <div className="grid grid-cols-2 gap-2.5" role="radiogroup">
            {roles.map(({ value, title, text, Icon }) => (
              <button
                type="button"
                key={value}
                role="radio"
                aria-checked={role === value}
                onClick={() => setValue('role', value)}
                className={cn(
                  'rounded-xl border p-3 text-left transition-colors',
                  role === value ? 'border-brand-400 bg-brand-500/10' : 'border-line bg-surface-2 hover:border-line-strong'
                )}
              >
                <Icon className={cn('mb-2 size-4.5', role === value ? 'text-brand-300' : 'text-ink-3')} />
                <span className="block text-sm font-medium">{title}</span>
                <span className="mt-0.5 block text-xs text-ink-3">{text}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <Field label="Full name" error={formState.errors.name?.message}>
          {(p) => <Input {...p} autoComplete="name" {...register('name')} />}
        </Field>
        <Field label="Email" error={formState.errors.email?.message}>
          {(p) => <Input {...p} type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" hint="8 characters or more" error={formState.errors.password?.message}>
            {(p) => <Input {...p} type="password" autoComplete="new-password" {...register('password')} />}
          </Field>
          <Field label="Confirm password" error={formState.errors.confirm?.message}>
            {(p) => <Input {...p} type="password" autoComplete="new-password" {...register('confirm')} />}
          </Field>
        </div>
        <Button type="submit" className="w-full" size="lg" loading={formState.isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
