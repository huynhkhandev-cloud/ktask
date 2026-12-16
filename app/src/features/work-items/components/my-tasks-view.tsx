import { WORK_ITEM_PRIORITIES, type WorkItemSummaryDto } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, Flame, Inbox, Layers, Search } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'
import { workspaceKeys, workspacesApi } from '../../workspaces'
import { Banner } from '../../../shared/ui/display'
import { TrafficLights } from '../../../shared/ui/glass/traffic-lights'
import { Select } from '../../../shared/ui/form-controls'
import { workItemKeys, workItemsApi } from '../api/work-items-api'
import { MyTasksEmpty } from './my-tasks-empty'
import { TaskGroup } from './my-tasks-list'

type MyTasksTab = 'all' | 'today' | 'overdue' | 'no-date'

const DAY_MS = 24 * 60 * 60 * 1000

const TABS = [
  { id: 'all', label: 'all', Icon: Layers, color: '#d63a00' },
  { id: 'today', label: 'today', Icon: CalendarClock, color: '#2563eb' },
  { id: 'overdue', label: 'overdue', Icon: Flame, color: '#dc2626' },
  { id: 'no-date', label: 'noDate', Icon: Inbox, color: '#b45309' },
] as const

type Bucket = Exclude<MyTasksTab, 'all'> | 'upcoming'

const BUCKETS: Bucket[] = ['overdue', 'today', 'upcoming', 'no-date']

function bucketOf(item: WorkItemSummaryDto, startOfToday: number): Bucket {
  if (!item.dueDate) return 'no-date'
  const due = new Date(item.dueDate).getTime()
  if (due < startOfToday) return 'overdue'
  return due < startOfToday + DAY_MS ? 'today' : 'upcoming'
}

export function MyTasksView() {
  const { t } = useTranslation('workItems')
  const { user } = useSession()
  const queryClient = useQueryClient()
  const reduce = useReducedMotion()
  const workspaceId = user?.currentWorkspaceId ?? null

  const [search, setSearch] = useState('')
  const [priority, setPriority] = useState('')
  const [selectedTab, setSelectedTab] = useState<MyTasksTab | null>(null)
  const [startOfToday] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  })

  const tasksQuery = useQuery({
    queryKey: workItemKeys.myTasks(workspaceId),
    queryFn: () => workItemsApi.listMyTasks(),
    enabled: Boolean(workspaceId),
  })

  const prefsQuery = useQuery({
    queryKey: workspaceKeys.viewPreferences(workspaceId),
    queryFn: () => workspacesApi.listViewPreferences(),
    enabled: Boolean(workspaceId),
  })

  const savePrefMutation = useMutation({
    mutationFn: (defaultTab: MyTasksTab) =>
      workspacesApi.saveViewPreference({
        projectId: null,
        preferences: {
          hideDoneItems: false,
          assignedToMe: false,
          types: [],
          priorities: [],
          assigneeIds: [],
          sprint: null,
          hiddenStatusIds: [],
          defaultTab,
        },
      }),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: workspaceKeys.viewPreferences(workspaceId),
      }),
  })

  const savedTab = useMemo<MyTasksTab>(() => {
    const entry = (prefsQuery.data ?? []).find((p) => p.projectId === null)
    const val = entry?.preferences.defaultTab
    if (val === 'today' || val === 'overdue' || val === 'no-date' || val === 'all') {
      return val
    }
    return 'all'
  }, [prefsQuery.data])

  const activeTab: MyTasksTab = selectedTab ?? savedTab

  const items = useMemo(() => {
    const list = tasksQuery.data ?? []
    const needle = search.trim().toLowerCase()

    return list.filter((item) => {
      if (
        needle &&
        !item.title.toLowerCase().includes(needle) &&
        !item.key.toLowerCase().includes(needle)
      ) {
        return false
      }
      if (priority && item.priority !== priority) return false
      return activeTab === 'all' || bucketOf(item, startOfToday) === activeTab
    })
  }, [tasksQuery.data, search, priority, activeTab, startOfToday])

  function switchTab(next: MyTasksTab) {
    setSelectedTab(next)
    savePrefMutation.mutate(next)
  }

  const all = tasksQuery.data ?? []
  const countOf = (tab: MyTasksTab) =>
    tab === 'all' ? all.length : all.filter((item) => bucketOf(item, startOfToday) === tab).length
  const bucketLabel: Record<Bucket, string> = {
    overdue: t('myTasks.tabs.overdue'),
    today: t('myTasks.tabs.today'),
    upcoming: t('myTasks.upcoming'),
    'no-date': t('myTasks.tabs.noDate'),
  }

  const active = TABS.find((tab) => tab.id === activeTab) ?? TABS[0]
  const clearFilters = () => {
    setSearch('')
    setPriority('')
  }

  return (
    <div className="lg lg-strong grid min-h-[calc(100dvh-11rem)] overflow-hidden rounded-[28px] lg:grid-cols-[16rem_1fr]">
      <div className="flex min-w-0 flex-col gap-4 border-line bg-surface-muted p-4 max-lg:border-b lg:border-r">
        <TrafficLights />
        <h1 className="px-2 text-2xl font-extrabold tracking-tight">{t('myTasks.title')}</h1>
        <div className="flex gap-1 overflow-x-auto lg:grid">
          {TABS.map(({ id, label, Icon, color }) => (
            <button
              key={id}
              type="button"
              aria-pressed={activeTab === id}
              onClick={() => switchTab(id)}
              className={`relative isolate flex shrink-0 items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-sm font-bold transition-colors ${activeTab === id ? '' : 'hover:bg-surface'}`}
            >
              {activeTab === id && (
                <motion.span
                  layoutId="my-tasks-tab"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 -z-10 rounded-2xl"
                  style={{ backgroundColor: `${color}24` }}
                />
              )}
              <span className="grid size-8 shrink-0 place-items-center rounded-full text-white" style={{ backgroundColor: color }}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="flex-1 whitespace-nowrap">{t(`myTasks.tabs.${label}`)}</span>
              <span className="text-text-muted tabular-nums">{countOf(id)}</span>
            </button>
          ))}
        </div>
        <p className="mt-auto px-2 text-xs text-text-muted max-lg:hidden">{t('myTasks.description')}</p>
      </div>

      <div className="relative isolate flex min-w-0 flex-col">
        {/* The room takes on the colour of the tab. */}
        <motion.div
          key={active.id}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="pointer-events-none absolute inset-0 -z-10"
          style={{ background: `radial-gradient(36rem 22rem at 100% 0%, ${active.color}22, transparent 70%)` }}
        />
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-3">
          <label className="flex h-11 min-w-48 flex-1 items-center gap-3 rounded-full bg-surface-muted px-4 focus-within:ring-2 focus-within:ring-accent">
            <Search className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
            <input
              aria-label={t('myTasks.searchAria')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('filters.searchPlaceholder')}
              className="w-full bg-transparent text-sm font-medium outline-none"
            />
          </label>
          <Select
            aria-label={t('myTasks.priorityFilterAria')}
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="h-11 !w-52 !rounded-full !px-4 font-bold max-sm:!w-full"
          >
            <option value="">{t('filters.allPriorities')}</option>
            {WORK_ITEM_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {t(`priorities.${p}`, { defaultValue: p })}
              </option>
            ))}
          </Select>
        </div>

        <motion.div
          key={active.id}
          initial={reduce ? false : { opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-1 flex-col"
        >
          <div className="flex items-baseline gap-3 px-6 pt-5">
            <h2 className="text-3xl font-extrabold tracking-tighter" style={{ color: active.color }}>
              {t(`myTasks.tabs.${active.label}`)}
            </h2>
            <span className="text-sm font-bold text-text-muted tabular-nums">{items.length}</span>
          </div>
        {tasksQuery.isError && (
          <div className="p-3">
            <Banner tone="error">{t('myTasks.loadError')}</Banner>
          </div>
        )}

        {tasksQuery.isPending ? (
          <p className="p-6 text-sm text-text-muted">{t('myTasks.loading')}</p>
        ) : items.length === 0 ? (
          <MyTasksEmpty
            tab={active.label}
            icon={active.Icon}
            color={active.color}
            isFiltered={Boolean(search.trim() || priority)}
            onClear={clearFilters}
          />
        ) : (
          <div className="px-3 pb-4">
            {BUCKETS.map((bucket) => {
              const group = items.filter((item) => bucketOf(item, startOfToday) === bucket)
              return group.length > 0 ? (
                <TaskGroup key={bucket} label={bucketLabel[bucket]} items={group} startOfToday={startOfToday} />
              ) : null
            })}
          </div>
        )}
        </motion.div>
      </div>
    </div>
  )
}
