import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, LogOut, Menu, Settings, X } from 'lucide-react'
import { LayoutGroup } from 'motion/react'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { authApi, authKeys, useSession } from '../../features/auth'
import { CommandSearch } from '../../features/search'
import { NotificationBell, useRealtime } from '../../features/notifications'
import { WorkspacePicker, WorkspaceSwitcher } from '../../features/workspaces'
import { configureApiClient } from '../../shared/lib/api-client'
import {
  chooseWorkspace,
  getActiveWorkspaceId,
  setActiveWorkspaceId,
} from '../../shared/lib/workspace-storage'
import { Avatar } from '../../shared/ui/display'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../shared/ui/dropdown-menu'
import '../../shared/ui/glass/glass.css'
import { LocaleSegment } from '../../shared/ui/glass/locale-segment'
import { ThemeSwitch } from '../../shared/ui/glass/theme-switch'
import { Wallpaper } from '../../shared/ui/glass/wallpaper'
import './shell.css'
import { hasNavAccess, NAV_SECTIONS } from '../navigation'
import { Sidebar } from './sidebar'

const RAIL_KEY = 'ktask.sidebar.collapsed'

const iconButton =
  'grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface hover:bg-surface-muted'

export function AppShell() {
  const { t } = useTranslation(['common', 'shell'])
  const flags = useSession()
  const [isMenuOpen, setMenuOpen] = useState(false)
  const [isRail, setRail] = useState(() => localStorage.getItem(RAIL_KEY) === 'true')
  const toggleRail = () => {
    localStorage.setItem(RAIL_KEY, String(!isRail))
    setRail(!isRail)
  }
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const closeMenu = () => setMenuOpen(false)

  useEffect(() => {
    configureApiClient({
      getWorkspaceId: getActiveWorkspaceId,
      onUnauthorized: () => {
        const returnTo = `${location.pathname}${location.search}`
        void navigate(`/login?returnTo=${encodeURIComponent(returnTo)}`, {
          replace: true,
        })
      },
      onWorkspaceDenied: () => {
        setActiveWorkspaceId(null)
        void queryClient.invalidateQueries({ queryKey: authKeys.me })
        void navigate('/dashboard', { replace: true })
      },
    })
  }, [location.pathname, location.search, navigate, queryClient])

  const { user, isPending, isError, refetch } = flags
  const choice = user ? chooseWorkspace(user) : null
  const openId = choice?.kind === 'open' ? choice.id : null
  const serverWorkspaceId = user?.currentWorkspaceId ?? null

  const refetchedFor = useRef<string | null>(null)
  useEffect(() => {
    if (!choice) return
    if (choice.kind === 'none' && getActiveWorkspaceId()) {
      setActiveWorkspaceId(null)
      return
    }
    if (openId && getActiveWorkspaceId() !== openId) {
      setActiveWorkspaceId(openId)
    }
    if (openId && openId !== serverWorkspaceId && refetchedFor.current !== openId) {
      refetchedFor.current = openId
      void refetch()
    }
  }, [choice, openId, serverWorkspaceId, refetch])

  const logoutMutation = useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: async () => {
      setActiveWorkspaceId(null)
      queryClient.clear()
      void navigate('/login', { replace: true })
    },
  })

  const workspaceReady =
    choice?.kind === 'none' || (openId !== null && openId === serverWorkspaceId)
  useRealtime(openId, Boolean(user && workspaceReady && openId))

  if (isPending) {
    return (
      <div className="grid min-h-dvh place-items-center bg-app-bg text-sm text-text-muted">
        {t('shell:actions.loadingWorkspace')}
      </div>
    )
  }

  if (isError || !user) {
    const returnTo = `${location.pathname}${location.search}`
    return (
      <Navigate
        to={`/login?returnTo=${encodeURIComponent(returnTo)}`}
        replace
      />
    )
  }

  const allowNoWorkspaceRoute =
    location.pathname.startsWith('/settings') ||
    location.pathname.startsWith('/guide') ||
    location.pathname.startsWith('/platform')

  if (
    choice?.kind === 'pick' ||
    (choice?.kind === 'none' && !allowNoWorkspaceRoute)
  ) {
    return <WorkspacePicker user={user} />
  }

  if (!workspaceReady) {
    return (
      <div className="grid min-h-dvh place-items-center bg-app-bg text-sm text-text-muted">
        {t('shell:actions.openingWorkspace')}
      </div>
    )
  }

  return (
    <div className="app-shell glass-scope flex min-h-dvh">
      <Wallpaper />
      <aside
        data-collapsed={isRail}
        className={`side-frame fixed inset-y-0 left-0 z-20 shrink-0 p-3 lg:sticky lg:top-0 lg:block lg:h-dvh ${
          isMenuOpen ? 'block' : 'hidden'
        }`}
      >
        <Sidebar onNavigate={closeMenu} collapsed={isRail} onToggle={toggleRail} />
      </aside>
      {isMenuOpen && (
        <button
          type="button"
          aria-label={t('actions.closeMenu')}
          onClick={closeMenu}
          className="fixed inset-0 z-10 bg-black/40 lg:hidden"
        />
      )}
      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className="sticky top-2 z-[9] mx-2 mt-2 flex h-16 sm:h-[76px] items-center justify-between gap-1.5 app-glass rounded-[24px] px-1.5 sm:top-3 sm:mx-3 sm:mt-3 sm:gap-4 sm:px-4 lg:ml-0">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              aria-label={t(
                isMenuOpen ? 'actions.closeNavigation' : 'actions.openNavigation',
              )}
              aria-expanded={isMenuOpen}
              onClick={() => setMenuOpen(!isMenuOpen)}
              className={`${iconButton} lg:hidden`}
            >
              {isMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
            <Suspense fallback={null}>
              <WorkspaceSwitcher user={user} />
            </Suspense>
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 sm:gap-3">
            <Suspense fallback={null}>
              <CommandSearch
                pages={NAV_SECTIONS.flatMap((section) => section.items)
                  .filter((item) => hasNavAccess(item.access, flags))
                  .map((item) => ({ path: item.path, label: t(`shell:${item.labelKey}`), icon: item.icon }))}
              />
            </Suspense>
            <Suspense fallback={null}>
              <NotificationBell />
            </Suspense>
            <div className="hidden items-center gap-2 sm:flex">
              <LocaleSegment />
              <ThemeSwitch />
            </div>
            <span aria-hidden="true" className="mx-1 hidden h-7 w-px bg-line sm:block" />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={user.displayName}
                  className="flex h-11 items-center gap-2.5 rounded-full border border-line bg-surface px-1 text-sm sm:pr-3 transition-colors hover:bg-surface-muted data-[state=open]:bg-surface-muted"
                >
                  <span className="shrink-0 overflow-hidden rounded-full">
                    <Avatar
                      id={user.id}
                      name={user.displayName}
                      src={user.avatarUrl}
                      size="sm"
                    />
                  </span>
                  <span className="hidden max-w-44 truncate font-bold xl:inline">
                    {user.displayName}
                  </span>
                  <ChevronDown className="hidden size-3.5 text-text-muted sm:block" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {/* Phones have no room for these in the header. */}
                <div className="flex items-center justify-between gap-3 px-1 py-1 sm:hidden">
                  <LayoutGroup id="account-menu">
                    <LocaleSegment />
                  </LayoutGroup>
                  <ThemeSwitch />
                </div>
                <DropdownMenuItem onSelect={() => void navigate('/settings')}>
                  <Settings className="size-3.5 text-text-muted" />
                  {t('shell:nav.items.settings')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={logoutMutation.isPending}
                  onSelect={() => logoutMutation.mutate()}
                >
                  <LogOut className="size-3.5 text-text-muted" />
                  {t('shell:actions.signOut')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="app-main w-full min-w-0 px-4 py-8 sm:px-7 lg:pl-4">
          <Suspense fallback={null}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
