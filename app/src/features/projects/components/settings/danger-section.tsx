import { useMutation, useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Button } from '../../../../shared/ui/button'
import { Banner } from '../../../../shared/ui/display'
import { Input } from '../../../../shared/ui/form-controls'
import { SettingsCard } from '../../../../shared/ui/settings-card'
import { projectKeys, projectsApi } from '../../api/projects-api'
import { useProjectContext } from '../../context/project-context'
import { useSettingsNotice } from './use-settings-notice'

export function DangerSection() {
  const { t } = useTranslation('projects')
  const { project, workspaceId } = useProjectContext()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { notice, fail } = useSettingsNotice()
  const [confirmDeleteKey, setConfirmDeleteKey] = useState('')

  const deleteProjectMutation = useMutation({
    mutationFn: () => projectsApi.delete(project.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: projectKeys.all(workspaceId) })
      void navigate('/projects', { replace: true })
    },
    onError: fail(t('settings.notices.deleteError')),
  })

  return (
    <div className="grid gap-3">
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}
      <SettingsCard
        icon={TriangleAlert}
        title={t('settings.general.dangerZone')}
        description={<Trans i18nKey="settings.general.deleteDescription" ns="projects" values={{ key: project.key }} components={{ key: <span className="font-bold text-text" /> }} />}
      >
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-600/40 bg-red-600/5 p-3">
          <Input
            aria-label={t('settings.general.confirmKeyAria')}
            value={confirmDeleteKey}
            onChange={(e) => setConfirmDeleteKey(e.target.value.toUpperCase())}
            placeholder={project.key}
            className="max-w-xs"
          />
          <Button
            variant="danger"
            disabled={confirmDeleteKey !== project.key || deleteProjectMutation.isPending}
            onClick={() => deleteProjectMutation.mutate()}
          >
            {t('settings.general.deleteProject')}
          </Button>
        </div>
      </SettingsCard>
    </div>
  )
}
