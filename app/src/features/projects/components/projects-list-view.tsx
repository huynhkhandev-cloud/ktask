import {
  PROJECT_TYPES,
  type ProjectGroupDto,
} from '@ktask/contracts'
import { useQuery } from '@tanstack/react-query'
import { FolderKanban, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { useSession } from '../../auth'
import { Banner } from '../../../shared/ui/display'
import { Select } from '../../../shared/ui/form-controls'
import { projectKeys, projectsApi } from '../api/projects-api'
import { CreateProjectDialog } from './create-project-dialog'
import { ProjectCard } from './project-card'
import { ProjectsRail } from './projects-rail'
import { ProjectGroupsDialog } from './project-groups-dialog'

export function ProjectsListView() {
  const { t } = useTranslation('projects')
  const { user } = useSession()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [createOpen, setCreateOpen] = useState(false)
  const [groupsOpen, setGroupsOpen] = useState(false)

  const workspaceId = user?.currentWorkspaceId ?? null
  const canAdmin =
    user?.workspaceRole === 'WorkspaceOwner' ||
    user?.workspaceRole === 'WorkspaceAdmin'

  const q = searchParams.get('q') ?? ''
  const statusFilter = searchParams.get('status') ?? 'Active'
  const typeFilter = searchParams.get('type') ?? ''
  const groupFilter = searchParams.get('group') ?? ''
  const roleFilter = searchParams.get('role') ?? ''

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next, { replace: true })
  }

  const projectsQuery = useQuery({
    queryKey: projectKeys.list(workspaceId, statusFilter === 'All' ? 'all' : statusFilter),
    queryFn: () =>
      projectsApi.list({
        status: statusFilter === 'All' ? undefined : statusFilter,
        pageSize: 100,
      }),
    enabled: Boolean(workspaceId),
  })

  const groupsQuery = useQuery({
    queryKey: projectKeys.groups(workspaceId),
    queryFn: () => projectsApi.listGroups(),
    enabled: Boolean(workspaceId),
  })

  const groupMap = useMemo(() => {
    const map = new Map<string, ProjectGroupDto>()
    for (const g of groupsQuery.data ?? []) map.set(g.id, g)
    return map
  }, [groupsQuery.data])

  const filtered = useMemo(() => {
    const items = projectsQuery.data?.items ?? []
    const needle = q.trim().toLowerCase()
    return items.filter((p) => {
      if (
        needle &&
        !p.name.toLowerCase().includes(needle) &&
        !p.key.toLowerCase().includes(needle) &&
        !(p.description ?? '').toLowerCase().includes(needle)
      ) {
        return false
      }
      if (typeFilter && p.type !== typeFilter) return false
      if (groupFilter === '__none__' && p.projectGroupId !== null) return false
      if (groupFilter && groupFilter !== '__none__' && p.projectGroupId !== groupFilter)
        return false
      if (roleFilter === 'mine' && !p.myRole) return false
      return true
    })
  }, [projectsQuery.data, q, typeFilter, groupFilter, roleFilter])

  const newButton =
    'inline-flex h-11 items-center gap-2 rounded-full bg-[#d63a00] px-5 text-sm font-bold text-white transition-colors hover:bg-[#b83200]'
  const select = 'h-11 !w-auto !rounded-full !px-4 font-bold max-sm:!w-full'

  return (
    <>
      <div className="lg lg-strong grid min-h-[calc(100dvh-11rem)] overflow-hidden rounded-[28px] lg:grid-cols-[16rem_1fr]">
        <ProjectsRail
          status={statusFilter}
          group={groupFilter}
          groups={groupsQuery.data ?? []}
          canAdmin={canAdmin}
          onStatus={(value) => setFilter('status', value)}
          onGroup={(value) => setFilter('group', value)}
          onManageGroups={() => setGroupsOpen(true)}
        />

        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-3 border-b border-line p-3">
            <label className="flex h-11 min-w-48 flex-1 items-center gap-3 rounded-full bg-surface-muted px-4 focus-within:ring-2 focus-within:ring-accent">
              <Search className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
              <input
                aria-label={t('list.filters.searchAria')}
                placeholder={t('list.filters.searchPlaceholder')}
                value={q}
                onChange={(e) => setFilter('q', e.target.value)}
                className="w-full bg-transparent text-sm font-medium outline-none"
              />
            </label>
            <Select aria-label={t('list.filters.typeAria')} value={typeFilter} onChange={(e) => setFilter('type', e.target.value)} className={select}>
              <option value="">{t('list.filters.allTypes')}</option>
              {PROJECT_TYPES.map((projectType) => (
                <option key={projectType} value={projectType}>
                  {t(`enums.types.${projectType}`, { defaultValue: projectType })}
                </option>
              ))}
            </Select>
            <Select aria-label={t('list.filters.membershipAria')} value={roleFilter} onChange={(e) => setFilter('role', e.target.value)} className={select}>
              <option value="">{t('list.filters.allVisible')}</option>
              <option value="mine">{t('list.filters.myProjects')}</option>
            </Select>
            {canAdmin && (
              <button type="button" onClick={() => setCreateOpen(true)} className={newButton}>
                <Plus className="size-4" aria-hidden="true" />
                {t('list.newProjectButton')}
              </button>
            )}
          </div>

          {projectsQuery.isError && (
            <div className="p-3">
              <Banner tone="error">{t('list.loadError')}</Banner>
            </div>
          )}

          {projectsQuery.isPending ? (
            <div className="grid gap-4 p-4 sm:grid-cols-2 2xl:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-60 animate-pulse rounded-[24px] bg-surface-muted" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="grid flex-1 place-content-center justify-items-center gap-3 px-6 py-12 text-center">
              <div aria-hidden="true" className="mb-4 flex items-end">
                {['#2563eb', '#d63a00', '#15803d'].map((color, index) => (
                  <span
                    key={color}
                    className={`-mx-2 grid h-28 w-24 content-between rounded-2xl p-3 text-white shadow-lg ${index === 1 ? 'z-10 mb-4' : index === 0 ? '-rotate-12' : 'rotate-12'}`}
                    style={{ backgroundColor: color }}
                  >
                    <FolderKanban className="size-6" />
                    <span className="h-2 w-12 rounded-full bg-white/60" />
                  </span>
                ))}
              </div>
              <p className="text-lg font-extrabold tracking-tight">{t('list.emptyTitle')}</p>
              <p className="max-w-[44ch] text-sm text-text-muted">{canAdmin ? t('list.emptyHintAdmin') : t('list.emptyHintMember')}</p>
              <p className="text-xs text-text-muted">{t('list.emptyStart')}</p>
            </div>
          ) : (
            <ul className="grid content-start gap-4 p-4 sm:grid-cols-2 2xl:grid-cols-3">
              {filtered.map((project, index) => (
                <ProjectCard
                  key={project.id}
                  index={index}
                  project={project}
                  group={project.projectGroupId ? groupMap.get(project.projectGroupId) : undefined}
                />
              ))}
              {canAdmin && (
                <li>
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="grid h-full min-h-60 w-full place-content-center justify-items-center gap-3 rounded-[24px] border-2 border-dashed border-line text-sm font-bold text-text-muted transition-colors hover:border-accent hover:text-accent"
                  >
                    <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent">
                      <Plus className="size-6" aria-hidden="true" />
                    </span>
                    {t('list.addTile')}
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      </div>

      <CreateProjectDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        workspaceId={workspaceId}
        groups={groupsQuery.data ?? []}
        onCreated={(created) => {
          void navigate(`/projects/${created.id}/board`)
        }}
      />

      <ProjectGroupsDialog
        open={groupsOpen}
        onClose={() => setGroupsOpen(false)}
        workspaceId={workspaceId}
        groups={groupsQuery.data ?? []}
      />
    </>
  )
}
