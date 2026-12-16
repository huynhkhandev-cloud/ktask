import { zodResolver } from '@hookform/resolvers/zod'
import { type InviteMemberInput, inviteMemberSchema } from '@ktask/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Copy } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input, Select } from '../../../shared/ui/form-controls'
import { workspaceKeys, workspacesApi } from '../api/workspaces-api'
import { ASSIGNABLE_ROLES } from './workspace-roles'

export function InviteDialog({
  open,
  workspaceId,
  onClose,
  onInvited,
}: {
  open: boolean
  workspaceId: string | null
  onClose: () => void
  onInvited: () => void
}) {
  const { t } = useTranslation('workspaces')
  const queryClient = useQueryClient()
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const inviteForm = useForm({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: {
      email: '',
      displayName: '',
      role: 'WorkspaceStakeholder' as const,
    },
  })

  const inviteMutation = useMutation({
    mutationFn: (values: InviteMemberInput) => workspacesApi.createInvitation(values),
    onSuccess: async (created) => {
      inviteForm.reset({ email: '', displayName: '', role: 'WorkspaceStakeholder' })
      // Stay open when the mail failed: this is the only chance to copy the link.
      if (created.undeliveredInviteUrl) {
        setShareUrl(created.undeliveredInviteUrl)
      } else {
        onClose()
        onInvited()
      }
      await queryClient.invalidateQueries({
        queryKey: workspaceKeys.invitations(workspaceId),
      })
    },
  })

  const close = () => {
    setShareUrl(null)
    setCopied(false)
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t('teams.inviteDialog.title')}
      description={t('teams.inviteDialog.description')}
    >
      {shareUrl ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
          <Banner tone="warning">{t('teams.inviteDialog.notDelivered')}</Banner>
          <code className="rounded-xl bg-surface-muted p-3 text-xs break-all">{shareUrl}</code>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                void navigator.clipboard?.writeText(shareUrl)
                setCopied(true)
              }}
            >
              <Copy className="size-3.5" aria-hidden="true" />
              {t(copied ? 'teams.inviteDialog.copied' : 'teams.inviteDialog.copyLink')}
            </Button>
            <Button onClick={close}>{t('teams.inviteDialog.done')}</Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          {inviteMutation.error && (
            <Banner tone="error">{translateApiError(inviteMutation.error, t)}</Banner>
          )}
          <form
            onSubmit={inviteForm.handleSubmit((values) =>
              inviteMutation.mutate(values as InviteMemberInput),
            )}
            className="grid gap-4"
            noValidate
          >
            <FormField
              id="invite-email"
              label={t('teams.inviteDialog.emailLabel')}
              error={inviteForm.formState.errors.email?.message}
            >
              <Input
                id="invite-email"
                type="email"
                placeholder={t('teams.inviteDialog.emailPlaceholder')}
                autoFocus
                {...inviteForm.register('email')}
              />
            </FormField>
            <FormField
              id="invite-name"
              label={t('teams.inviteDialog.displayNameLabel')}
              error={inviteForm.formState.errors.displayName?.message}
            >
              <Input
                id="invite-name"
                type="text"
                placeholder={t('teams.inviteDialog.displayNamePlaceholder')}
                {...inviteForm.register('displayName')}
              />
            </FormField>
            <FormField
              id="invite-role"
              label={t('teams.inviteDialog.roleLabel')}
              error={inviteForm.formState.errors.role?.message}
            >
              <Select id="invite-role" {...inviteForm.register('role')}>
                {ASSIGNABLE_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {t(`roles.${role}`, { defaultValue: role })}
                  </option>
                ))}
              </Select>
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={close}>
                {t('actions.cancel', { ns: 'common' })}
              </Button>
              <Button type="submit" disabled={inviteMutation.isPending}>
                {inviteMutation.isPending
                  ? t('teams.inviteDialog.sending')
                  : t('teams.inviteDialog.submit')}
              </Button>
            </div>
          </form>
        </div>
      )}
    </Dialog>
  )
}
