import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router';
import { PageLoader } from '@/components/ui/Feedback';
import { AppLayout } from '@/components/layout/AppLayout';
import { SocketProvider } from '@/context/SocketContext';
import { GuestOnly, RequireAuth, RequireRole } from './guards';
import ProjectLayout, { MembersOnly } from '@/features/projects/ProjectLayout';
import { ForbiddenPage, NotFoundPage } from '@/features/misc/StatusPages';
import ProjectsListPage from '@/features/projects/ProjectsListPage';

const page = (load: () => Promise<{ default: ComponentType }>) => {
  const C = lazy(load);
  return (
    <Suspense fallback={<PageLoader />}>
      <C />
    </Suspense>
  );
};
const membersOnly = (node: ReactNode) => <MembersOnly>{node}</MembersOnly>;

export const router = createBrowserRouter([
  { path: '/', element: page(() => import('@/features/marketing/LandingPage')) },
  {
    element: <GuestOnly />,
    children: [
      { path: '/login', element: page(() => import('@/features/auth/LoginPage')) },
      { path: '/register', element: page(() => import('@/features/auth/RegisterPage')) },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: (
          <SocketProvider>
            <AppLayout />
          </SocketProvider>
        ),
        children: [
          { path: '/dashboard', element: page(() => import('@/features/dashboard/DashboardPage')) },
          { path: '/leader', element: page(() => import('@/features/dashboard/LeaderDashboardPage')) },
          { path: '/projects', element: <ProjectsListPage key="explore" /> },
          { path: '/projects/mine', element: <ProjectsListPage key="mine" mine /> },
          {
            path: '/projects/new',
            element: <RequireRole roles={['LEADER', 'ADMIN']}>{page(() => import('@/features/projects/ProjectFormPage'))}</RequireRole>,
          },
          { path: '/projects/:id/edit', element: page(() => import('@/features/projects/ProjectFormPage')) },
          {
            path: '/projects/:id',
            element: <ProjectLayout />,
            children: [
              { index: true, element: page(() => import('@/features/projects/ProjectOverviewTab')) },
              {
                path: 'tasks',
                element: membersOnly(page(() => import('@/features/tasks/TaskBoardTab'))),
                children: [{ path: ':taskId', element: page(() => import('@/features/tasks/TaskDetailDialog')) }],
              },
              { path: 'team', element: membersOnly(page(() => import('@/features/projects/TeamTab'))) },
              { path: 'messages', element: membersOnly(page(() => import('@/features/projects/MessagesTab'))) },
              { path: 'files', element: membersOnly(page(() => import('@/features/projects/FilesTab'))) },
              { path: 'analytics', element: membersOnly(page(() => import('@/features/projects/AnalyticsTab'))) },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
          { path: '/tasks', element: page(() => import('@/features/tasks/MyTasksPage')) },
          { path: '/messages', element: page(() => import('@/features/messages/MessagesPage')) },
          { path: '/messages/:projectId', element: page(() => import('@/features/messages/MessagesPage')) },
          { path: '/people', element: page(() => import('@/features/people/PeoplePage')) },
          { path: '/users/:id', element: page(() => import('@/features/people/UserProfilePage')) },
          { path: '/invitations', element: page(() => import('@/features/invitations/InvitationsPage')) },
          { path: '/notifications', element: page(() => import('@/features/notifications/NotificationsPage')) },
          { path: '/profile', element: page(() => import('@/features/profile/ProfilePage')) },
          { path: '/profile/edit', element: page(() => import('@/features/profile/EditProfilePage')) },
          { path: '/settings', element: page(() => import('@/features/settings/SettingsPage')) },
          {
            path: '/admin',
            element: <RequireRole roles={['ADMIN']} />,
            children: [
              { index: true, element: page(() => import('@/features/admin/AdminDashboardPage')) },
              { path: 'users', element: page(() => import('@/features/admin/AdminUsersPage')) },
              { path: 'projects', element: page(() => import('@/features/admin/AdminProjectsPage')) },
              { path: 'skills', element: page(() => import('@/features/admin/AdminSkillsPage')) },
            ],
          },
          { path: '/forbidden', element: <ForbiddenPage /> },
          { path: '/app/*', element: <Navigate to="/dashboard" replace /> },
        ],
      },
    ],
  },
  { path: '*', element: <Outlet />, children: [{ path: '*', element: <NotFoundPage standalone /> }] },
]);
