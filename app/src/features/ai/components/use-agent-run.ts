import { type AgentKind, type AgUiEvent, ERROR_CODES } from '@ktask/contracts'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { aiApi } from '../api/ai-api'

export interface AgentTarget {
  projectId: string
  kind: AgentKind
  epicId?: string
  sprintId?: string
}

/** Streams one agent and keeps what it said so far. */
export function useAgentRun({ projectId, kind, epicId, sprintId }: AgentTarget) {
  const { t } = useTranslation('ai')
  const [running, setRunning] = useState(false)
  const [logs, setLogs] = useState<string[]>([])
  const [snapshot, setSnapshot] = useState<Record<string, unknown> | null>(null)
  const [runId, setRunId] = useState(0)
  const [errorState, setErrorState] = useState<{
    message: string
    isQuota: boolean
  } | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const needsPrompt = kind === 'work-item-draft' || kind === 'query-builder'

  const run = async (prompt: string) => {
    if (needsPrompt && !prompt.trim()) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setRunning(true)
    setErrorState(null)
    setLogs([])
    setSnapshot(null)
    setRunId((id) => id + 1)

    const payload: Record<string, unknown> = { projectId }
    if (needsPrompt) payload.prompt = prompt.trim()
    if (kind === 'epic-breakdown' && epicId) {
      payload.epicId = epicId
      if (prompt.trim()) payload.guidance = prompt.trim()
    }
    if (kind === 'sprint-planner' && sprintId) {
      payload.sprintId = sprintId
      if (prompt.trim()) payload.goal = prompt.trim()
    }

    try {
      await aiApi.streamAgent(kind, payload, {
        signal: controller.signal,
        onEvent: (evt: AgUiEvent) => {
          if (evt.type === 'TOOL_CALL_START' && evt.toolName) {
            setLogs((prev) => [
              ...prev,
              t('agent.logs.readingTool', { toolName: evt.toolName }),
            ])
          } else if (evt.type === 'TEXT_MESSAGE_CONTENT' && evt.delta) {
            setLogs((prev) => [...prev, evt.delta!])
          } else if (
            evt.type === 'STATE_SNAPSHOT' &&
            evt.snapshot &&
            typeof evt.snapshot === 'object'
          ) {
            setSnapshot(evt.snapshot as Record<string, unknown>)
          } else if (evt.type === 'RUN_ERROR') {
            const translatedCode = evt.code
              ? t(`errors.codes.${evt.code}`, {
                  ns: 'common',
                  defaultValue: '',
                })
              : ''
            setErrorState({
              message: translatedCode || evt.message || t('agent.errors.failed'),
              isQuota:
                evt.code === ERROR_CODES.quotaExceeded ||
                evt.code === ERROR_CODES.featureNotInPlan,
            })
          }
        },
      })
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setLogs((prev) => [...prev, t('agent.logs.cancelled')])
      } else if (err instanceof ApiError) {
        setErrorState({
          message: translateApiError(err, t),
          isQuota:
            err.code === ERROR_CODES.quotaExceeded ||
            err.code === ERROR_CODES.featureNotInPlan,
        })
      } else {
        setErrorState({
          message:
            err instanceof Error ? err.message : t('agent.errors.requestFailed'),
          isQuota: false,
        })
      }
    } finally {
      setRunning(false)
    }
  }

  const cancelRun = () => {
    abortRef.current?.abort()
  }

  return { running, logs, snapshot, errorState, runId, needsPrompt, run, cancel: cancelRun }
}
