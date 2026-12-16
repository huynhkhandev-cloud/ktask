import type { AdHocQueryInput } from '@ktask/contracts'
import { useMutation, useQuery } from '@tanstack/react-query'
import { LoaderCircle, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { getActiveWorkspaceId } from '../../../shared/lib/workspace-storage'
import { Button } from '../../../shared/ui/button'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input, Select } from '../../../shared/ui/form-controls'
import { aiApi } from '../../ai'
import { projectKeys, projectsApi } from '../../projects'
import { queriesApi } from '../../queries'
import { ResultRow } from './result-row'

const MIN_PROMPT = 3

/** The query-builder agent turns a sentence into a filter, which is then run. */
async function search(projectId: string, prompt: string) {
  let definition: AdHocQueryInput['definition'] | undefined
  let failure = ''
  await aiApi.streamAgent(
    'query-builder',
    { projectId, prompt },
    {
      onEvent: (event) => {
        if (event.type === 'RUN_ERROR') failure = event.message ?? 'RUN_ERROR'
        if (event.type !== 'STATE_SNAPSHOT') return
        const snapshot = event.snapshot as { proposal?: { definition?: AdHocQueryInput['definition'] } }
        definition = snapshot?.proposal?.definition
      },
    },
  )
  if (!definition) throw new Error(failure)
  return queriesApi.runAdHoc({ projectId, definition, page: 1, pageSize: 25 })
}

export function SmartSearch({ onOpen }: { onOpen: (path: string) => void }) {
  const { t } = useTranslation(['search', 'common'])
  const workspaceId = getActiveWorkspaceId()
  const [chosen, setChosen] = useState('')
  const [prompt, setPrompt] = useState('')

  const projects = useQuery({
    queryKey: projectKeys.list(workspaceId),
    queryFn: () => projectsApi.list(),
    enabled: Boolean(workspaceId),
  })
  const list = projects.data?.items ?? []
  const projectId = chosen || list[0]?.id || ''

  const run = useMutation({ mutationFn: (text: string) => search(projectId, text) })
  const submit = (text: string) => {
    if (projectId && text.trim().length >= MIN_PROMPT) run.mutate(text.trim())
  }

  if (!projects.isLoading && list.length === 0) {
    return <p className="py-10 text-center text-sm text-text-muted">{t('smart.noProject')}</p>
  }

  const examples = t('smart.examples', { returnObjects: true }) as string[]

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        submit(prompt)
      }}
    >
      <FormField id="smart-project" label={t('smart.project')}>
        <Select id="smart-project" value={projectId} onChange={(event) => setChosen(event.target.value)}>
          {list.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </Select>
      </FormField>
      <FormField id="smart-prompt" label={t('smart.prompt')}>
        <Input
          id="smart-prompt"
          autoFocus
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={t('smart.placeholder')}
        />
      </FormField>
      <div className="flex flex-wrap gap-2">
        {examples.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => {
              setPrompt(example)
              submit(example)
            }}
            className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-text-muted hover:border-accent hover:text-text"
          >
            {example}
          </button>
        ))}
      </div>
      <Button type="submit" disabled={run.isPending || !projectId}>
        {run.isPending ? (
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Sparkles className="size-4" aria-hidden="true" />
        )}
        {run.isPending ? t('smart.running') : t('smart.run')}
      </Button>

      {run.error && (
        <Banner tone="error">{run.error.message ? translateApiError(run.error, t) : t('smart.failed')}</Banner>
      )}
      {run.data && (
        <div className="max-h-[30dvh] overflow-y-auto">
          <p className="px-3 py-1.5 text-xs font-bold text-text-muted">{t('smart.found', { count: run.data.total })}</p>
          {run.data.items.map((item) => (
            <ResultRow
              key={item.id}
              tag={item.key}
              title={item.title}
              meta={item.statusName}
              onPick={() => onOpen(`/projects/${item.projectId}/work-items/${item.id}`)}
            />
          ))}
        </div>
      )}
    </form>
  )
}
