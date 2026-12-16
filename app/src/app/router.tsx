import { type ComponentType, lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, type RouteObject } from 'react-router'
import { LoginForm, RegisterForm } from '../features/auth'
import {
  AccountPage,
  ChooseUsernamePage,
  ForgotPasswordPage,
  InvitePage,
  ResetPasswordPage,
  VerifyEmailPage,
} from '../pages/auth-pages'
import { CrashPage, SignInErrorPage } from '../pages/error-pages'
import { NotFoundPage } from '../pages/not-found-page'
import { GuestOnlyRoute, RequireAccess } from './guards'
import { publicRoutes } from './public-routes'
import { BrandLoader } from '../shared/ui/brand-loader'
import { AppShell } from './layouts/app-shell'

function lazyNamed<T extends Record<string, unknown>>(
  loader: () => Promise<T>,
  exportName: keyof T,
) {
  const Comp = lazy<ComponentType>(() =>
    loader().then((mod) => ({ default: mod[exportName] as ComponentType })),
  )
  return function LazyRoute() {
    const { t } = useTranslation('common')
    return (
      <Suspense
        fallback={<BrandLoader label={t('states.loading')} />}
      >
        <Comp />
      </Suspense>
    )
  }
}

const ProjectArchivedPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectArchivedPage',
)
const ProjectBacklogPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectBacklogPage',
)
const ProjectBoardPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectBoardPage',
)
const ProjectDependenciesPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectDependenciesPage',
)
const ProjectIssuesPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectIssuesPage',
)
const ProjectLayoutPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectLayoutPage',
)
const ProjectMemberReportPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectMemberReportPage',
)
const ProjectMetricsPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectMetricsPage',
)
const ProjectQueriesPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectQueriesPage',
)
const ProjectReportsPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectReportsPage',
)
const ProjectRetrospectivesPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectRetrospectivesPage',
)
const ProjectSettingsPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectSettingsPage',
)
const ProjectTestsPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectTestsPage',
)
const ProjectWikiPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectWikiPage',
)
const ProjectWorkloadPage = lazyNamed(
  () => import('../pages/project-pages'),
  'ProjectWorkloadPage',
)
const WorkItemDetailPage = lazyNamed(
  () => import('../pages/project-pages'),
  'WorkItemDetailPage',
)
const ProjectsPage = lazyNamed(
  () => import('../pages/projects-page'),
  'ProjectsPage',
)
const DashboardPage = lazyNamed(
  () => import('../pages/dashboard-page'),
  'DashboardPage',
)
const MyTasksPage = lazyNamed(() => import('../pages/my-tasks-page'), 'MyTasksPage')
const MyPerformancePage = lazyNamed(
  () => import('../pages/analytics-pages'),
  'MyPerformancePage',
)
const OwnerPerformancesPage = lazyNamed(
  () => import('../pages/analytics-pages'),
  'OwnerPerformancesPage',
)
const GoalsPage = lazyNamed(() => import('../pages/analytics-pages'), 'GoalsPage')
const WorkspaceReportsPage = lazyNamed(
  () => import('../pages/reports-page'),
  'WorkspaceReportsPage',
)
const TeamsPage = lazyNamed(() => import('../pages/teams-page'), 'TeamsPage')
const SettingsPage = lazyNamed(() => import('../pages/settings-page'), 'SettingsPage')
const UserProfilePage = lazyNamed(
  () => import('../pages/user-profile-page'),
  'UserProfilePage',
)
const OAuthConsentPage = lazyNamed(
  () => import('../pages/oauth-consent-page'),
  'OAuthConsentPage',
)
const GuidePage = lazyNamed(() => import('../pages/guide-page'), 'GuidePage')
const WorkspaceBillingPage = lazyNamed(
  () => import('../pages/billing-pages'),
  'WorkspaceBillingPage',
)
const PlatformUsersPage = lazyNamed(
  () => import('../pages/platform-users-page'),
  'PlatformUsersPage',
)
const PlatformSubscriptionsPage = lazyNamed(
  () => import('../pages/billing-pages'),
  'PlatformSubscriptionsPage',
)
const PlatformPlansPage = lazyNamed(
  () => import('../pages/billing-pages'),
  'PlatformPlansPage',
)
const PlatformPaymentsPage = lazyNamed(
  () => import('../pages/billing-pages'),
  'PlatformPaymentsPage',
)

const pageRoutes: RouteObject[] = [
  {
    element: <GuestOnlyRoute />,
    children: [
      {
        element: <AccountPage />,
        children: [
          { path: '/login', element: <LoginForm /> },
          { path: '/register', element: <RegisterForm /> },
        ],
      },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/auth/choose-username', element: <ChooseUsernamePage /> },
    ],
  },
  { path: '/verify-email', element: <VerifyEmailPage /> },
  { path: '/invite/:token', element: <InvitePage /> },
  {
    path: '/',
    // A route-level lazy, so the prerender and the first client render wait for it.
    lazy: async () => ({
      Component: (await import('../pages/landing-page')).LandingPage,
    }),
    handle: { namespaces: ['landing'] },
  },
  ...publicRoutes,
  { path: '/auth/error', element: <SignInErrorPage /> },
  { path: '*', element: <NotFoundPage /> },
  {
    element: <AppShell />,
    children: [
      { path: '/dashboard', element: <DashboardPage /> },
      {
        path: '/my-tasks',
        element: (
          <RequireAccess access="memberNotStakeholder">
            <MyTasksPage />
          </RequireAccess>
        ),
      },
      {
        path: '/projects',
        element: (
          <RequireAccess access="member">
            <ProjectsPage />
          </RequireAccess>
        ),
      },
      {
        path: '/projects/:projectId',
        element: (
          <RequireAccess access="member">
            <ProjectLayoutPage />
          </RequireAccess>
        ),
        children: [
          { index: true, element: <Navigate to="board" replace /> },
          { path: 'board', element: <ProjectBoardPage /> },
          { path: 'backlog', element: <ProjectBacklogPage /> },
          { path: 'issues', element: <ProjectIssuesPage /> },
          { path: 'dependencies', element: <ProjectDependenciesPage /> },
          { path: 'archived', element: <ProjectArchivedPage /> },
          { path: 'settings', element: <ProjectSettingsPage /> },
          { path: 'work-items/:workItemId', element: <WorkItemDetailPage /> },
          {
            path: 'work-items/:workItemId/attachments',
            element: <WorkItemDetailPage />,
          },
          { path: 'queries', element: <ProjectQueriesPage /> },
          { path: 'reports', element: <ProjectReportsPage /> },
          { path: 'wiki', element: <ProjectWikiPage /> },
          { path: 'tests', element: <ProjectTestsPage /> },
          { path: 'workload', element: <ProjectWorkloadPage /> },
          { path: 'member-report', element: <ProjectMemberReportPage /> },
          { path: 'metrics', element: <ProjectMetricsPage /> },
          {
            path: 'retrospectives',
            element: <ProjectRetrospectivesPage />,
          },
        ],
      },
      {
        path: '/my-performance',
        element: (
          <RequireAccess access="memberNotStakeholder">
            <MyPerformancePage />
          </RequireAccess>
        ),
      },
      {
        path: '/performances',
        element: (
          <RequireAccess access="owner">
            <OwnerPerformancesPage />
          </RequireAccess>
        ),
      },
      {
        path: '/goals',
        element: (
          <RequireAccess access="member">
            <GoalsPage />
          </RequireAccess>
        ),
      },
      {
        path: '/reports',
        element: (
          <RequireAccess access="adminOrStakeholder">
            <WorkspaceReportsPage />
          </RequireAccess>
        ),
      },
      {
        path: '/teams',
        element: (
          <RequireAccess access="admin">
            <TeamsPage />
          </RequireAccess>
        ),
      },
      { path: '/settings', element: <SettingsPage /> },
      { path: '/settings/billing', element: <Navigate to="/billing" replace /> },
      {
        path: '/billing',
        element: (
          <RequireAccess access="admin">
            <WorkspaceBillingPage />
          </RequireAccess>
        ),
      },
      {
        path: '/platform/users',
        element: (
          <RequireAccess access="platformAdmin">
            <PlatformUsersPage />
          </RequireAccess>
        ),
      },
      {
        path: '/platform/subscriptions',
        element: (
          <RequireAccess access="platformAdmin">
            <PlatformSubscriptionsPage />
          </RequireAccess>
        ),
      },
      {
        path: '/platform/plans',
        element: (
          <RequireAccess access="platformAdmin">
            <PlatformPlansPage />
          </RequireAccess>
        ),
      },
      {
        path: '/platform/payments',
        element: (
          <RequireAccess access="platformAdmin">
            <PlatformPaymentsPage />
          </RequireAccess>
        ),
      },
      { path: '/guide', element: <GuidePage /> },
      { path: '/oauth/consent', element: <OAuthConsentPage /> },
      { path: '/profile', element: <Navigate to="/settings" replace /> },
      { path: '/users/:userId', element: <UserProfilePage /> },
    ],
  },
]

export const routes: RouteObject[] = pageRoutes.map((route) => ({
  ...route,
  errorElement: <CrashPage />,
}))
