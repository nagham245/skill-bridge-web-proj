import { useQuery } from '@tanstack/react-query';
import { Pencil, Settings } from 'lucide-react';
import { usersApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { ButtonLink } from '@/components/ui/Button';
import { ErrorState, PageLoader } from '@/components/ui/Feedback';
import { ProfileView } from './ProfileView';

export default function ProfilePage() {
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.profile, queryFn: usersApi.me });
  if (isPending) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <ProfileView
      user={data}
      email={data.email}
      actions={
        <>
          <ButtonLink to="/profile/edit" icon={<Pencil className="size-4" />}>
            Edit profile & skills
          </ButtonLink>
          <ButtonLink to="/settings" variant="ghost" icon={<Settings className="size-4" />}>
            Settings
          </ButtonLink>
        </>
      }
      empty={
        <div className="rounded-lg border border-dashed border-line-strong p-6 text-center">
          <p className="text-sm text-ink-2">Add your skills so leaders can find you and projects can show your match.</p>
          <ButtonLink to="/profile/edit" size="sm" className="mt-3">
            Add skills
          </ButtonLink>
        </div>
      }
    />
  );
}
