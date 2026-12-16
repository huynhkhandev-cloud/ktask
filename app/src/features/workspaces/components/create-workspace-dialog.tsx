import { zodResolver } from '@hookform/resolvers/zod'
import { type CreateWorkspaceInput, createWorkspaceSchema } from '@ktask/contracts'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { reloadIntoWorkspace } from '../../../shared/lib/workspace-storage'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input } from '../../../shared/ui/form-controls'
import { workspacesApi } from '../api/workspaces-api'

export function CreateWorkspaceDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { t } = useTranslation('workspaces')
  const form = useForm<CreateWorkspaceInput>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: { name: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: CreateWorkspaceInput) => workspacesApi.createWorkspace(values),
    onSuccess: (created) => {
      form.reset()
      onClose()
      reloadIntoWorkspace(created.id, '/dashboard')
    },
  })

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('createDialog.title')}
      description={t('createDialog.description')}
    >
      <div className="grid gap-4">
        {mutation.error && (
          <Banner tone="error">{translateApiError(mutation.error, t)}</Banner>
        )}
        <form
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          className="grid gap-4"
          noValidate
        >
          <FormField
            id="workspace-name"
            label={t('createDialog.nameLabel')}
            hint={t('createDialog.nameHint')}
            error={form.formState.errors.name?.message}
          >
            <Input
              id="workspace-name"
              type="text"
              placeholder={t('createDialog.namePlaceholder')}
              autoFocus
              {...form.register('name')}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={onClose}>
              {t('actions.cancel', { ns: 'common' })}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending
                ? t('createDialog.creating')
                : t('createDialog.submit')}
            </Button>
          </div>
        </form>
      </div>
    </Dialog>
  )
}
