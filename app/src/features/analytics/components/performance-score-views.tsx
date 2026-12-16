import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Save, Gauge } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input } from '../../../shared/ui/form-controls'
import { SettingsCard } from '../../../shared/ui/settings-card'
import { analyticsApi, analyticsKeys } from '../api/analytics-api'

const WEIGHTS = [
  { key: 'onTimeWeight', label: 'onTime', color: '#2a78d6' },
  { key: 'qualityWeight', label: 'quality', color: '#15915f' },
  { key: 'outputWeight', label: 'output', color: '#d97706' },
  { key: 'overdueControlWeight', label: 'overdueControl', color: '#7c5cd6' },
] as const

export function PerformanceSettingsPanel() {
  const { t } = useTranslation('analytics')
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null
  const isAdmin =
    user?.workspaceRole === 'WorkspaceOwner' ||
    user?.workspaceRole === 'WorkspaceAdmin'
  const queryClient = useQueryClient()

  const settingsQuery = useQuery({
    queryKey: analyticsKeys.settings(workspaceId),
    queryFn: () => analyticsApi.getSettings(),
    enabled: Boolean(workspaceId),
  })

  const [draft, setDraft] = useState<Partial<{
    timezone: string
    onTimeWeight: number
    qualityWeight: number
    outputWeight: number
    overdueControlWeight: number
    wipCapPerMember: number
  }>>({})
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const current = {
    timezone: draft.timezone ?? settingsQuery.data?.timezone ?? 'Asia/Ho_Chi_Minh',
    onTimeWeight: draft.onTimeWeight ?? settingsQuery.data?.onTimeWeight ?? 30,
    qualityWeight: draft.qualityWeight ?? settingsQuery.data?.qualityWeight ?? 30,
    outputWeight: draft.outputWeight ?? settingsQuery.data?.outputWeight ?? 25,
    overdueControlWeight:
      draft.overdueControlWeight ?? settingsQuery.data?.overdueControlWeight ?? 15,
    wipCapPerMember: draft.wipCapPerMember ?? settingsQuery.data?.wipCapPerMember ?? 3,
  }

  const saveMutation = useMutation({
    mutationFn: () => analyticsApi.updateSettings(current),
    onSuccess: () => {
      setDraft({})
      setNotice({ tone: 'success', text: t('settings.savedNotice') })
      void queryClient.invalidateQueries({
        queryKey: analyticsKeys.settings(workspaceId),
      })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('settings.saveError'),
      }),
  })

  if (!workspaceId) return null

  return (
    <SettingsCard icon={Gauge} title={t('settings.title')} description={t('settings.description')}>
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          saveMutation.mutate()
        }}
        className="grid gap-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="ps-tz" label={t('settings.timezoneLabel')}>
            <Input
              id="ps-tz"
              value={current.timezone}
              disabled={!isAdmin}
              onChange={(e) => setDraft((p) => ({ ...p, timezone: e.target.value }))}
            />
          </FormField>
          <FormField id="ps-wip" label={t('settings.wipCapLabel')}>
            <Input
              id="ps-wip"
              type="number"
              min={1}
              max={100}
              value={current.wipCapPerMember}
              disabled={!isAdmin}
              onChange={(e) =>
                setDraft((p) => ({ ...p, wipCapPerMember: Number(e.target.value) || 3 }))
              }
            />
          </FormField>
        </div>

        <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
          {WEIGHTS.map(({ key, color }) => (
            <span key={key} style={{ flexGrow: current[key], backgroundColor: color }} />
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {WEIGHTS.map(({ key, label, color }) => (
            <div key={key} className="grid gap-2 rounded-2xl border border-line border-t-4 p-3" style={{ borderTopColor: color }}>
              <FormField id={`ps-${key}`} label={t(`settings.weights.${label}`)}>
                <Input
                  id={`ps-${key}`}
                  type="number"
                  min={0}
                  max={100}
                  disabled={!isAdmin}
                  value={current[key]}
                  onChange={(e) => setDraft((p) => ({ ...p, [key]: Number(e.target.value) || 0 }))}
                />
              </FormField>
            </div>
          ))}
        </div>

        {isAdmin && (
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={saveMutation.isPending}>
              <Save className="size-3.5" />
              {t('settings.saveButton')}
            </Button>
          </div>
        )}
      </form>
    </SettingsCard>
  )
}
