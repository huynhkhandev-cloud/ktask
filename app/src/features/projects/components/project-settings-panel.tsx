import { type LucideIcon, IdCard, Tags, TriangleAlert, UsersRound, Workflow } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Banner } from '../../../shared/ui/display'
import { useProjectContext } from '../context/project-context'
import { DangerSection } from './settings/danger-section'
import { GeneralSection } from './settings/general-section'
import { LabelsSection } from './settings/labels-section'
import { MembersSection } from './settings/members-section'
import { WorkflowSection } from './settings/workflow-section'

type Group = 'project' | 'connect' | 'system'

/** A section another feature plugs into the settings page. */
export interface SettingsExtraSection {
  id: 'templates' | 'integrations' | 'webhooks' | 'automation' | 'audit'
  group: Group
  icon: LucideIcon
  permission: Parameters<ReturnType<typeof useProjectContext>['hasPermission']>[0]
  content: ReactNode
}

export function ProjectSettingsPanel({ extraSections = [] }: { extraSections?: SettingsExtraSection[] }) {
  const { t } = useTranslation('projects')
  const { hasPermission } = useProjectContext()
  const [params, setParams] = useSearchParams()
  const own = (id: 'general' | 'workflow' | 'labels' | 'members', icon: LucideIcon, content: ReactNode) =>
    ({ id, group: 'project' as Group, icon, permission: 'ProjectSettings' as const, content })

  const sections = [
    own('general', IdCard, null),
    own('workflow', Workflow, <WorkflowSection />),
    own('labels', Tags, <LabelsSection />),
    own('members', UsersRound, <MembersSection />),
    ...extraSections,
    { id: 'danger' as const, group: 'system' as Group, icon: TriangleAlert, permission: 'ProjectAdmin' as const, content: <DangerSection /> },
  ].filter((section) => hasPermission(section.permission))

  if (sections.length === 0) return <Banner tone="warning">{t('settings.noAccess')}</Banner>

  const active = sections.find((section) => section.id === params.get('section')) ?? sections[0]!
  const hasGeneral = sections.some((section) => section.id === 'general')

  return (
    <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[14rem_1fr]">
      <nav aria-label={t('settings.nav.label')} className="flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-surface p-2 lg:sticky lg:top-3 lg:grid lg:overflow-visible">
        {sections.map((section, index) => {
          const Icon = section.icon
          const selected = section.id === active.id
          return (
            <Fragment key={section.id}>
              {sections[index - 1]?.group !== section.group && (
                <p className="hidden px-3 pt-2 pb-1 text-xs font-bold text-text-muted lg:block">{t(`settings.nav.${section.group}`)}</p>
              )}
              <button
                type="button"
                aria-current={selected ? 'page' : undefined}
                onClick={() => setParams({ section: section.id }, { replace: true })}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-bold transition-colors ${
                  selected ? 'bg-[#d63a00] text-white' : section.id === 'danger' ? 'text-red-600 hover:bg-red-600/10' : 'text-text-muted hover:bg-surface-muted hover:text-text'
                }`}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {t(`settings.tabs.${section.id}`)}
              </button>
            </Fragment>
          )
        })}
      </nav>

      <div className="grid min-w-0 gap-3">
        {/* Stays mounted so unsaved edits survive a look at another section. */}
        {hasGeneral && (
          <div hidden={active.id !== 'general'}>
            <GeneralSection />
          </div>
        )}
        {active.content}
      </div>
    </div>
  )
}
