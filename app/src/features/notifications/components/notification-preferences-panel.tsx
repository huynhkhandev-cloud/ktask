import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Mail } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Banner } from '../../../shared/ui/display'
import { SettingsCard } from '../../../shared/ui/settings-card'
import { Switch } from '../../../shared/ui/switch'
import { notificationKeys, notificationsApi } from '../api/notifications-api'

export function NotificationPreferencesPanel() {
  const { t, i18n } = useTranslation('notifications')
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null
  const queryClient = useQueryClient()
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const prefsQuery = useQuery({
    queryKey: notificationKeys.emailPrefs(workspaceId),
    queryFn: () => notificationsApi.getEmailPreferences(),
    enabled: Boolean(workspaceId),
  })

  const updateMutation = useMutation({
    mutationFn: (entry: { eventType: string; emailEnabled: boolean }) =>
      notificationsApi.updateEmailPreferences({ preferences: [entry] }),
    onSuccess: () => {
      setNotice({ tone: 'success', text: t('preferences.saved') })
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.emailPrefs(workspaceId),
      })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, i18n.t)
            : t('preferences.saveError'),
      }),
  })

  if (!workspaceId) return null

  return (
    <SettingsCard icon={Mail} title={t('preferences.title')} description={t('preferences.description')}>
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      {prefsQuery.isPending ? (
        <p className="text-sm text-text-muted">{t('preferences.loading')}</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {(prefsQuery.data ?? []).map((pref) => (
            <Switch
              key={pref.eventType}
              checked={pref.emailEnabled}
              disabled={updateMutation.isPending}
              label={t(`flows.${pref.eventType}`, { defaultValue: pref.label })}
              onChange={(emailEnabled) => updateMutation.mutate({ eventType: pref.eventType, emailEnabled })}
            />
          ))}
        </div>
      )}
    </SettingsCard>
  )
}
