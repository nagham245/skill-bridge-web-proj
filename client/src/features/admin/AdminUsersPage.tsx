import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, Trash2, Users } from 'lucide-react';
import { adminApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { errorMessage } from '@/api/client';
import { useUser } from '@/context/AuthContext';
import { Card, PageHeader, Pagination } from '@/components/ui/Layout';
import { Select } from '@/components/ui/Form';
import { IconButton } from '@/components/ui/Button';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { Avatar } from '@/components/ui/Avatar';
import { RoleBadge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/format';
import { ROLES, ROLE_LABEL } from '@/lib/labels';
import { useDebounced } from '@/lib/useDebounced';
import type { AdminUser, Role } from '@/lib/types';

export default function AdminUsersPage() {
  const me = useUser();
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<AdminUser | null>(null);
  const [roleChange, setRoleChange] = useState<{ user: AdminUser; role: Role } | null>(null);
  const q = useDebounced(search.trim());
  const query = { page, limit: 20, search: q || undefined, role: role || undefined };
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.adminUsers(query), queryFn: () => adminApi.users(query), placeholderData: keepPreviousData });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin'] });
    qc.invalidateQueries({ queryKey: ['people'] });
  };

  const setUserRole = useMutation({
    mutationFn: ({ user, role }: { user: AdminUser; role: Role }) => adminApi.setRole(user.id, role),
    onSuccess: (_, { user, role }) => {
      toast.success(`${user.name} is now ${ROLE_LABEL[role].toLowerCase() === 'admin' ? 'an admin' : `a ${ROLE_LABEL[role].toLowerCase()}`}`);
      setRoleChange(null);
      refresh();
    },
    onError: (err) => toast.error('Could not change the role', errorMessage(err)),
  });
  const remove = useMutation({
    mutationFn: (u: AdminUser) => adminApi.remove(u.id),
    onSuccess: (_, u) => {
      toast.success(`${u.name} was deleted`);
      setDeleting(null);
      refresh();
    },
    onError: (err) => toast.error('Could not delete the user', errorMessage(err)),
  });

  return (
    <>
      <PageHeader title="Users" description="Every account on the platform. Change global roles or delete accounts." />
      <div className="card mb-5 flex flex-wrap gap-2 p-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
          <input type="search" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} placeholder="Name or email" aria-label="Search users" className="field h-9 pl-9" />
        </div>
        <Select aria-label="Role" className="h-9 w-auto" value={role} onChange={(e) => (setRole(e.target.value as Role | ''), setPage(1))}>
          <option value="">All roles</option>
          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </Select>
      </div>
      <Card className="relative overflow-x-auto">
        {isPending ? (
          <SkeletonRows className="p-4" rows={6} />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.users.length === 0 ? (
          <EmptyState icon={<Users className="size-5" />} title="No users found" />
        ) : (
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-3">
                <th className="px-5 py-3 font-medium">User</th>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Joined</th>
                <th className="px-5 py-3 font-medium">Role</th>
                <th className="px-5 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.users.map((u) => {
                const self = u.id === me.id;
                return (
                  <tr key={u.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <Link to={self ? '/profile' : `/users/${u.id}`} className="flex items-center gap-3 font-medium hover:text-brand-200">
                        <Avatar id={u.id} name={u.name} size="sm" />
                        {u.name}
                        {self && <span className="text-xs font-normal text-ink-3">(you)</span>}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-ink-2">{u.email}</td>
                    <td className="px-5 py-3 text-ink-3">{formatDate(u.createdAt)}</td>
                    <td className="px-5 py-3">
                      {self ? (
                        <RoleBadge role={u.role} />
                      ) : (
                        <Select aria-label={`Role of ${u.name}`} className="h-8 w-32 text-[13px]" value={u.role} onChange={(e) => setRoleChange({ user: u, role: e.target.value as Role })}>
                          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                        </Select>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {!self && (
                        <IconButton size="sm" label={`Delete ${u.name}`} onClick={() => setDeleting(u)}>
                          <Trash2 className="size-4" />
                        </IconButton>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
      <Pagination pagination={data?.pagination} onPage={setPage} />
      <ConfirmDialog
        open={!!roleChange}
        onClose={() => setRoleChange(null)}
        onConfirm={() => roleChange && setUserRole.mutate(roleChange)}
        loading={setUserRole.isPending}
        title={`Change ${roleChange?.user.name}'s role to ${roleChange ? ROLE_LABEL[roleChange.role] : ''}?`}
        description={roleChange?.role === 'ADMIN' ? 'Admins can manage every user, project and the skill catalogue.' : roleChange?.role === 'LEADER' ? 'Leaders can create projects.' : 'Members join projects through invitations and cannot create projects.'}
        confirmLabel="Change role"
      />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
        loading={remove.isPending}
        danger
        title={`Delete ${deleting?.name}?`}
        description="Their memberships, skills, invitations and notifications are deleted; their messages and files stay without a sender, and their tasks become unassigned. Users who lead a project cannot be deleted until leadership is transferred."
        confirmLabel="Delete user"
      />
    </>
  );
}
