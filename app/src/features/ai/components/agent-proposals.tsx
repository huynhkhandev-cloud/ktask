import type {
  DeliveryRiskProposal,
  EpicStoryProposal,
  QueryBuilderProposal,
  SprintPlanProposalItem,
  WorkItemDraftProposal,
} from '@ktask/contracts'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiFetch } from '../../../shared/lib/api-client'
import { Button } from '../../../shared/ui/button'
import { Badge } from '../../../shared/ui/display'

/** What an agent proposed, with the buttons that turn it into real records. */
export function AgentProposals({
  snapshot,
  projectId,
  epicId,
  sprintId,
  onAccepted,
}: {
  snapshot: Record<string, unknown> | null
  projectId: string
  epicId?: string
  sprintId?: string
  onAccepted?: () => void
}) {
  const { t } = useTranslation('ai')
  const [acceptedKeys, setAcceptedKeys] = useState<Set<string>>(new Set())

  const acceptDraft = async (proposal: WorkItemDraftProposal) => {
    await apiFetch('/work-items', {
      method: 'POST',
      body: JSON.stringify({
        projectId,
        type: proposal.type,
        title: proposal.title,
        description: proposal.description,
        priority: proposal.priority,
        storyPoints: proposal.storyPoints,
        statusId: proposal.statusId ?? undefined,
        sprintId: proposal.sprintId,
        assigneeId: proposal.assigneeId,
        parentId: proposal.parentId,
        labelIds: proposal.labelIds,
      }),
    })
    setAcceptedKeys((prev) => new Set(prev).add('draft'))
    onAccepted?.()
  }

  const acceptStory = async (story: EpicStoryProposal, idx: number) => {
    const desc =
      story.acceptanceCriteria.length > 0
        ? `${story.description}\n\n### ${t('agent.acceptanceCriteriaHeading')}\n${story.acceptanceCriteria.map((c) => `- [ ] ${c}`).join('\n')}`
        : story.description
    await apiFetch('/work-items', {
      method: 'POST',
      body: JSON.stringify({
        projectId,
        type: 'Story',
        title: story.title,
        description: desc,
        priority: story.priority,
        storyPoints: story.storyPoints,
        parentId: epicId ?? null,
      }),
    })
    setAcceptedKeys((prev) => new Set(prev).add(`story-${idx}`))
    onAccepted?.()
  }

  const acceptSprintItem = async (item: SprintPlanProposalItem) => {
    if (!sprintId) return
    await apiFetch(`/sprints/${sprintId}/items`, {
      method: 'POST',
      body: JSON.stringify({ workItemId: item.workItemId }),
    })
    setAcceptedKeys((prev) => new Set(prev).add(item.workItemId))
    onAccepted?.()
  }

  const acceptQuery = async (proposal: QueryBuilderProposal) => {
    await apiFetch('/queries', {
      method: 'POST',
      body: JSON.stringify({
        projectId,
        name: proposal.name,
        description: proposal.description,
        scope: 'Personal',
        definition: proposal.definition,
      }),
    })
    setAcceptedKeys((prev) => new Set(prev).add('query'))
    onAccepted?.()
  }

  return (
    <>
      {/* Draft Work Item Proposal */}
      {snapshot?.kind === 'work-item-draft' && Boolean(snapshot.proposal) && (
        <div className="grid gap-2 rounded-lg border border-line bg-canvas p-3 text-xs">
          {(() => {
            const p = snapshot.proposal as WorkItemDraftProposal
            const done = acceptedKeys.has('draft')
            return (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="accent">
                      {t(`workItemTypes.${p.type}`, { defaultValue: p.type })}
                    </Badge>
                    <Badge tone="neutral">
                      {t(`priorities.${p.priority}`, {
                        defaultValue: p.priority,
                      })}
                    </Badge>
                    <span className="font-semibold text-ink">{p.title}</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={done}
                    onClick={() => void acceptDraft(p)}
                  >
                    <Check className="mr-1 h-3.5 w-3.5" />
                    {done ? t('agent.draft.created') : t('agent.draft.accept')}
                  </Button>
                </div>
                <p className="whitespace-pre-wrap text-ink-muted">{p.description}</p>
              </>
            )
          })()}
        </div>
      )}

      {/* Epic Breakdown Proposals */}
      {snapshot?.kind === 'epic-breakdown' && Array.isArray(snapshot.proposals) && (
        <div className="grid gap-2">
          {(snapshot.proposals as EpicStoryProposal[]).map((story, idx) => {
            const done = acceptedKeys.has(`story-${idx}`)
            return (
              <div
                key={idx}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-line bg-canvas p-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">
                      {t(`priorities.${story.priority}`, {
                        defaultValue: story.priority,
                      })}
                    </Badge>
                    <Badge tone="accent">
                      {t('agent.storyPoints', { points: story.storyPoints })}
                    </Badge>
                    <span className="font-semibold text-ink">{story.title}</span>
                  </div>
                  <p className="mt-1 text-ink-muted">{story.description}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={done}
                  onClick={() => void acceptStory(story, idx)}
                >
                  <Check className="mr-1 h-3.5 w-3.5" />
                  {done ? t('agent.epic.added') : t('agent.epic.accept')}
                </Button>
              </div>
            )
          })}
        </div>
      )}

      {/* Sprint Planner Proposals */}
      {snapshot?.kind === 'sprint-planner' && Array.isArray(snapshot.proposals) && (
        <div className="grid gap-2">
          {(snapshot.proposals as SprintPlanProposalItem[]).map((item) => {
            const done = acceptedKeys.has(item.workItemId)
            return (
              <div
                key={item.workItemId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-canvas p-3 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-ink">
                    {item.key}
                  </span>{' '}
                  <span className="font-medium text-ink">{item.title}</span>
                  {item.storyPoints !== null && (
                    <span className="ml-2 text-ink-muted">
                      {t('agent.storyPointsParen', {
                        points: item.storyPoints,
                      })}
                    </span>
                  )}
                  <div className="mt-0.5 text-ink-muted">{item.reason}</div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={done}
                  onClick={() => void acceptSprintItem(item)}
                >
                  <Check className="mr-1 h-3.5 w-3.5" />
                  {done ? t('agent.sprint.added') : t('agent.sprint.accept')}
                </Button>
              </div>
            )
          })}
        </div>
      )}

      {/* Delivery Risks */}
      {snapshot?.kind === 'delivery-risk' && Array.isArray(snapshot.proposals) && (
        <div className="grid gap-2">
          {(snapshot.proposals as DeliveryRiskProposal[]).map((risk, idx) => (
            <div
              key={idx}
              className="grid gap-1 rounded-lg border border-line bg-canvas p-3 text-xs"
            >
              <div className="flex items-center gap-2">
                <Badge
                  tone={
                    risk.severity === 'Critical' || risk.severity === 'High'
                      ? 'danger'
                      : risk.severity === 'Medium'
                        ? 'warning'
                        : 'success'
                  }
                >
                  {t(`severities.${risk.severity}`, {
                    defaultValue: risk.severity,
                  })}
                </Badge>
                <span className="font-semibold text-ink">{risk.area}</span>
              </div>
              <p className="text-ink">{risk.description}</p>
              <p className="text-ink-muted">
                {t('agent.risk.suggestion', { suggestion: risk.suggestion })}
              </p>
              {risk.workItemKeys.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {risk.workItemKeys.map((k) => (
                    <Badge key={k} tone="neutral">
                      {k}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Query Builder Proposal */}
      {snapshot?.kind === 'query-builder' && Boolean(snapshot.proposal) && (
        <div className="grid gap-2 rounded-lg border border-line bg-canvas p-3 text-xs">
          {(() => {
            const p = snapshot.proposal as QueryBuilderProposal
            const done = acceptedKeys.has('query')
            return (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-ink">{p.name}</span>
                    <div className="text-ink-muted">{p.description}</div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={done}
                    onClick={() => void acceptQuery(p)}
                  >
                    <Check className="mr-1 h-3.5 w-3.5" />
                    {done ? t('agent.query.saved') : t('agent.query.accept')}
                  </Button>
                </div>
                <details>
                  <summary className="cursor-pointer font-bold text-text-muted">{t('chat.definition')}</summary>
                  <pre className="mt-1 overflow-x-auto rounded bg-surface p-2 text-[11px] text-ink">
                  {JSON.stringify(p.definition, null, 2)}
                </pre>
                </details>
              </>
            )
          })()}
        </div>
      )}
    </>
  )
}
