import { Link, Navigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { usersApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { useUser } from '@/context/AuthContext';
import { ErrorState, PageLoader } from '@/components/ui/Feedback';
import { ProfileView } from '@/features/profile/ProfileView';

export default function UserProfilePage() {
  const { id } = useParams();
  const userId = Number(id);
  const me = useUser();
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.user(userId), queryFn: () => usersApi.get(userId), enabled: userId > 0 && userId !== me.id });
  if (userId === me.id) return <Navigate to="/profile" replace />;
  return (
    <>
      <Link to="/people" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink">
        <ArrowLeft className="size-4" /> People
      </Link>
      {isPending ? <PageLoader /> : error ? <ErrorState error={error} onRetry={refetch} /> : <ProfileView user={data} />}
    </>
  );
}
