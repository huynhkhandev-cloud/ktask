import {
  PROJECT_TYPES,
  type ProjectDto,
  type ProjectGroupDto,
  type ProjectType,
} from '@ktask/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, Columns3, type LucideIcon, Repeat, Shuffle } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input, Select, Textarea } from '../../../shared/ui/form-controls'
import { DateInput } from '../../../shared/ui/date-input'
import { projectKeys, projectsApi } from '../api/projects-api'
import { ProjectFormAside } from './project-form-aside'

const PROJECT_COLORS = [
  '#FF4B0B',
  '#1D4ED8',
  '#047857',
  '#B45309',
  '#6D28D9',
  '#334155',
]

const TYPE_ICONS: Record<ProjectType, LucideIcon> = { Scrum: Repeat, Kanban: Columns3, Mixed: Shuffle }

function suggestProjectKey(name: string): string {
  const words = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return ''
  if (words.length === 1) return words[0].slice(0, 4)
  return words
    .map((w) => w[0])
    .join('')
    .slice(0, 6)
}

export function CreateProjectDialog({
  open,
  onClose,
  workspaceId,
  groups,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  workspaceId: string | null
  groups: ProjectGroupDto[]
  onCreated?: (project: ProjectDto) => void
}) {
  const { t } = useTranslation('projects')
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [keyTouched, setKeyTouched] = useState(false)
  const [type, setType] = useState<ProjectType>('Scrum')
  const [color, setColor] = useState(PROJECT_COLORS[0])
  const [projectGroupId, setProjectGroupId] = useState('')
  const [description, setDescription] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [definitionOfDone, setDefinitionOfDone] = useState('')
  const [showMore, setShowMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const createMutation = useMutation({
    mutationFn: () =>
      projectsApi.create({
        key: key.trim().toUpperCase(),
        name: name.trim(),
        type,
        color,
        projectGroupId: projectGroupId || null,
        description: description.trim() || null,
        startDate: startDate ? new Date(`${startDate}T00:00:00Z`).toISOString() : null,
        endDate: endDate ? new Date(`${endDate}T00:00:00Z`).toISOString() : null,
        definitionOfDone: definitionOfDone.trim() || null,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: projectKeys.all(workspaceId) })
      setName('')
      setKey('')
      setKeyTouched(false)
      setDescription('')
      setStartDate('')
      setEndDate('')
      setDefinitionOfDone('')
      setError(null)
      onClose()
      onCreated?.(created)
    },
    onError: (err) => {
      setError(
        err instanceof ApiError
          ? translateApiError(err, t)
          : t('createDialog.errors.createFailed'),
      )
    },
  })

  function handleNameChange(next: string) {
    setName(next)
    if (!keyTouched) {
      setKey(suggestProjectKey(next))
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError(t('createDialog.errors.nameRequired'))
      return
    }
    if (!/^[A-Z0-9]{1,10}$/.test(key.trim().toUpperCase())) {
      setError(t('createDialog.errors.keyInvalid'))
      return
    }
    createMutation.mutate()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('createDialog.title')}
      description={t('createDialog.description')}
      maxWidth="4xl"
    >
      <form onSubmit={handleSubmit} className="grid gap-6 md:grid-cols-[17rem_1fr]">
        <ProjectFormAside
          name={name.trim()}
          projectKey={key}
          type={t(`enums.types.${type}`, { defaultValue: type })}
          color={color}
          colors={PROJECT_COLORS}
          onColor={setColor}
        />

        <div className="grid min-w-0 content-start gap-4">
          {error && <Banner tone="error">{error}</Banner>}

          <div className="grid gap-4 sm:grid-cols-[1fr_130px]">
            <FormField id="proj-name" label={t('createDialog.fields.name')}>
              <Input
                id="proj-name"
                autoFocus
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder={t('createDialog.fields.namePlaceholder')}
                className="h-12 !text-base font-bold"
                required
              />
            </FormField>
            <FormField id="proj-key" label={t('createDialog.fields.key')} hint={t('createDialog.fields.keyHint')}>
              <Input
                id="proj-key"
                value={key}
                maxLength={10}
                onChange={(e) => {
                  setKeyTouched(true)
                  setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                }}
                placeholder={t('createDialog.fields.keyPlaceholder')}
                className="h-12 font-bold tracking-widest"
                required
              />
            </FormField>
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-[13px] font-bold">{t('createDialog.fields.methodology')}</legend>
            <div className="grid grid-cols-3 gap-2">
              {PROJECT_TYPES.map((projectType) => {
                const Icon = TYPE_ICONS[projectType]
                return (
                  <label
                    key={projectType}
                    className="grid cursor-pointer justify-items-center gap-2 rounded-2xl border border-line px-2 py-3.5 text-sm font-bold transition-colors hover:bg-surface-muted has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:ring-2 has-focus-visible:ring-accent"
                  >
                    <input
                      type="radio"
                      name="project-type"
                      value={projectType}
                      checked={type === projectType}
                      onChange={() => setType(projectType)}
                      className="sr-only"
                    />
                    <Icon className={`size-5 ${type === projectType ? 'text-accent' : 'text-text-muted'}`} aria-hidden="true" />
                    {t(`enums.types.${projectType}`, { defaultValue: projectType })}
                  </label>
                )
              })}
            </div>
            <p className="text-xs text-text-muted">{t(`createDialog.typeHints.${type}`)}</p>
          </fieldset>

          <FormField id="proj-group" label={t('createDialog.fields.projectGroup')}>
            <Select id="proj-group" value={projectGroupId} onChange={(e) => setProjectGroupId(e.target.value)}>
              <option value="">{t('createDialog.fields.noGroup')}</option>
              {groups
                .filter((g) => g.status === 'Active')
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    [{g.code}] {g.name}
                  </option>
                ))}
            </Select>
          </FormField>

          <button
            type="button"
            aria-expanded={showMore}
            onClick={() => setShowMore(!showMore)}
            className="flex items-center gap-2 justify-self-start text-sm font-bold text-accent"
          >
            <ChevronDown className={`size-4 transition-transform ${showMore ? 'rotate-180' : ''}`} aria-hidden="true" />
            {showMore ? t('createDialog.less') : t('createDialog.more')}
          </button>

          {showMore && (
            <>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="proj-start" label={t('createDialog.fields.startDate')}>
            <DateInput
              id="proj-start"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </FormField>
          <FormField id="proj-end" label={t('createDialog.fields.endDate')}>
            <DateInput
              id="proj-end"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </FormField>
        </div>

        <FormField id="proj-desc" label={t('createDialog.fields.description')}>
          <Textarea
            id="proj-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('createDialog.fields.descriptionPlaceholder')}
          />
        </FormField>

        <FormField
          id="proj-dod"
          label={t('createDialog.fields.definitionOfDone')}
        >
          <Textarea
            id="proj-dod"
            rows={2}
            value={definitionOfDone}
            onChange={(e) => setDefinitionOfDone(e.target.value)}
            placeholder={t('createDialog.fields.definitionOfDonePlaceholder')}
          />
        </FormField>

            </>
          )}

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={onClose}>
              {t('actions.cancel', { ns: 'common' })}
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? t('createDialog.creating') : t('createDialog.submit')}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  )
}
