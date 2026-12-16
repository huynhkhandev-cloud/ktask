import type { AgentKind } from '@ktask/contracts'
import { Sparkles, Square } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../shared/ui/button'
import { Badge } from '../../../shared/ui/display'
import { Input } from '../../../shared/ui/form-controls'
import { AgentFeedback } from './agent-feedback'
import { AgentProposals } from './agent-proposals'
import { useAgentRun } from './use-agent-run'

interface AiAgentPanelProps {
  projectId: string
  kind: AgentKind
  title: string
  placeholder?: string
  epicId?: string
  sprintId?: string
  onAccepted?: () => void
}

export function AiAgentPanel({
  projectId,
  kind,
  title,
  placeholder,
  epicId,
  sprintId,
  onAccepted,
}: AiAgentPanelProps) {
  const { t } = useTranslation('ai')
  const [prompt, setPrompt] = useState('')
  const { running, logs, snapshot, errorState, runId, needsPrompt, run, cancel } = useAgentRun({
    projectId,
    kind,
    epicId,
    sprintId,
  })

  return (
    <div className="lg lg-strong grid content-start gap-3 rounded-[24px] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#ff4b0b] to-[#7c3aed] text-white shadow-lg">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div className="grid justify-items-start gap-1">
            <span className="text-sm font-extrabold">{title}</span>
            <Badge tone="neutral">{t('agent.proposeOnly')}</Badge>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {running ? (
            <Button type="button" size="sm" variant="secondary" onClick={cancel}>
              <Square className="mr-1 h-3 w-3" />
              {t('agent.actions.cancel')}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={() => void run(prompt)}
              disabled={needsPrompt && !prompt.trim()}
            >
              <Sparkles className="mr-1 h-3.5 w-3.5" />
              {t('agent.actions.run')}
            </Button>
          )}
        </div>
      </div>

      {(needsPrompt || kind === 'epic-breakdown' || kind === 'sprint-planner') && (
        <Input
          className="h-11 !rounded-full !px-4"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            placeholder ??
            (needsPrompt
              ? t('agent.placeholders.prompt')
              : t('agent.placeholders.guidance'))
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !running) {
              e.preventDefault()
              void run(prompt)
            }
          }}
        />
      )}

      <AgentFeedback running={running} logs={logs} errorState={errorState} />
      <AgentProposals
        key={runId}
        snapshot={snapshot}
        projectId={projectId}
        epicId={epicId}
        sprintId={sprintId}
        onAccepted={onAccepted}
      />
    </div>
  )
}
