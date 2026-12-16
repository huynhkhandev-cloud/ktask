import {
  type AgentKind,
  type AgUiEvent,
  type AiEnhanceDescriptionInput,
  type AiGenerateAcInput,
  type AiGenerateStandupInput,
  type AiSummarizeSprintInput,
  type AiSummarizeWorkItemInput,
  type AiTextAssistResponse,
  WORKSPACE_HEADER,
} from '@ktask/contracts'
import { ApiError, apiFetch } from '../../../shared/lib/api-client'
import { getActiveWorkspaceId } from '../../../shared/lib/workspace-storage'

export const aiApi = {
  summarizeSprint(input: AiSummarizeSprintInput): Promise<AiTextAssistResponse> {
    return apiFetch('/ai/summarize-sprint', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  summarizeWorkItem(
    input: AiSummarizeWorkItemInput,
  ): Promise<AiTextAssistResponse> {
    return apiFetch('/ai/summarize-work-item', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  enhanceDescription(
    input: AiEnhanceDescriptionInput,
  ): Promise<AiTextAssistResponse> {
    return apiFetch('/ai/enhance-description', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  generateAc(input: AiGenerateAcInput): Promise<AiTextAssistResponse> {
    return apiFetch('/ai/generate-ac', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  generateStandup(input: AiGenerateStandupInput): Promise<AiTextAssistResponse> {
    return apiFetch('/ai/generate-standup', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  async streamAgent(
    kind: AgentKind,
    body: Record<string, unknown>,
    options: {
      onEvent: (event: AgUiEvent) => void
      signal?: AbortSignal
    },
  ): Promise<void> {
    const headers = new Headers({ 'Content-Type': 'application/json' })
    const wsId = getActiveWorkspaceId()
    if (wsId) headers.set(WORKSPACE_HEADER, wsId)

    const res = await fetch(`/api/agents/${kind}`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(body),
      signal: options.signal,
    })

    if (!res.ok) {
      const text = await res.text()
      let msg = `HTTP ${res.status}`
      let code: string | undefined
      try {
        const parsed = JSON.parse(text) as { error?: string; code?: string }
        if (parsed.error) msg = parsed.error
        if (parsed.code) code = parsed.code
      } catch {
        // keep fallback message
      }
      throw new ApiError(msg, res.status, code)
    }

    const reader = res.body?.getReader()
    if (!reader) return
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const chunks = buffer.split('\n\n')
      buffer = chunks.pop() ?? ''

      for (const chunk of chunks) {
        const dataLine = chunk
          .split('\n')
          .find((line) => line.startsWith('data:'))
        if (!dataLine) continue
        const jsonStr = dataLine.slice(5).trim()
        if (!jsonStr) continue
        try {
          const parsed = JSON.parse(jsonStr) as AgUiEvent
          options.onEvent(parsed)
        } catch {
          // skip malformed frame
        }
      }
    }
  },
}
