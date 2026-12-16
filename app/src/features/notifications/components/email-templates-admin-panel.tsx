import type { EmailFlowType } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, MailOpen, RotateCcw, Save } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Badge, Banner } from '../../../shared/ui/display'
import { FormField, Input, Select, Textarea } from '../../../shared/ui/form-controls'
import { SettingsCard } from '../../../shared/ui/settings-card'
import { SETTINGS_FORM } from '../../../shared/ui/settings-styles'
import { Switch } from '../../../shared/ui/switch'
import { notificationKeys, notificationsApi } from '../api/notifications-api'

export function EmailTemplatesAdminPanel() {
  const { t, i18n } = useTranslation('notifications')
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null
  const isAdmin =
    user?.workspaceRole === 'WorkspaceOwner' ||
    user?.workspaceRole === 'WorkspaceAdmin'
  const queryClient = useQueryClient()

  const [selectedFlow, setSelectedFlow] = useState<EmailFlowType>('WorkItemAssigned')
  const [draftSubject, setDraftSubject] = useState<string | null>(null)
  const [draftBody, setDraftBody] = useState<string | null>(null)
  const [draftEnabled, setDraftEnabled] = useState<boolean | null>(null)
  const [draftBrandName, setDraftBrandName] = useState<string | null>(null)
  const [draftAccent, setDraftAccent] = useState<string | null>(null)
  const [draftFooter, setDraftFooter] = useState<string | null>(null)
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const settingsQuery = useQuery({
    queryKey: notificationKeys.adminEmail(workspaceId),
    queryFn: () => notificationsApi.getAdminEmailSettings(),
    enabled: Boolean(workspaceId && isAdmin),
  })

  const data = settingsQuery.data
  const currentTpl = data?.templates.find((tpl) => tpl.eventType === selectedFlow)

  const brandName = draftBrandName ?? data?.branding.brandName ?? 'Ktask'
  const accentColor = draftAccent ?? data?.branding.accentColor ?? '#FF4B0B'
  const footerText = draftFooter ?? data?.branding.footerText ?? ''
  const subjectTemplate = draftSubject ?? currentTpl?.subjectTemplate ?? ''
  const bodyTemplate = draftBody ?? currentTpl?.bodyTemplate ?? ''
  const enabled = draftEnabled ?? currentTpl?.enabled ?? true

  const saveBrandingMutation = useMutation({
    mutationFn: () =>
      notificationsApi.updateEmailBranding({
        brandName: brandName.trim(),
        accentColor,
        footerText: footerText.trim() || null,
      }),
    onSuccess: () => {
      setNotice({ tone: 'success', text: t('admin.brandingSaved') })
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.adminEmail(workspaceId),
      })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, i18n.t)
            : t('admin.brandingSaveError'),
      }),
  })

  const saveTemplateMutation = useMutation({
    mutationFn: () =>
      notificationsApi.updateEmailTemplate(selectedFlow, {
        enabled,
        subjectTemplate,
        bodyTemplate,
      }),
    onSuccess: () => {
      setDraftSubject(null)
      setDraftBody(null)
      setDraftEnabled(null)
      setNotice({
        tone: 'success',
        text: t('admin.templateSaved', {
          flow: t(`flows.${selectedFlow}`, { defaultValue: selectedFlow }),
        }),
      })
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.adminEmail(workspaceId),
      })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, i18n.t)
            : t('admin.templateSaveError'),
      }),
  })

  const resetTemplateMutation = useMutation({
    mutationFn: () => notificationsApi.resetEmailTemplate(selectedFlow),
    onSuccess: () => {
      setDraftSubject(null)
      setDraftBody(null)
      setDraftEnabled(null)
      setPreviewHtml(null)
      setNotice({
        tone: 'success',
        text: t('admin.templateReset', {
          flow: t(`flows.${selectedFlow}`, { defaultValue: selectedFlow }),
        }),
      })
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.adminEmail(workspaceId),
      })
    },
  })

  const previewMutation = useMutation({
    mutationFn: () =>
      notificationsApi.previewEmailTemplate(selectedFlow, {
        subjectTemplate,
        bodyTemplate,
      }),
    onSuccess: (res) => setPreviewHtml(res.html),
  })

  if (!isAdmin || !workspaceId) return null

  return (
    <SettingsCard
      icon={MailOpen}
      title={t('admin.title')}
      description={t('admin.description')}
      aside={data && <Badge tone={data.mailEnabled ? 'success' : 'warning'}>{data.mailEnabled ? t('admin.mailEnabled') : t('admin.mailDisabled')}</Badge>}
    >
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          saveBrandingMutation.mutate()
        }}
        className={SETTINGS_FORM}
      >
        <h3 className="text-xs font-semibold tracking-wider text-text-muted uppercase">
          {t('admin.brandingHeading')}
        </h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField id="eb-name" label={t('admin.brandNameLabel')}>
            <Input
              id="eb-name"
              value={brandName}
              onChange={(e) => setDraftBrandName(e.target.value)}
            />
          </FormField>
          <FormField id="eb-color" label={t('admin.accentColorLabel')}>
            <div className="flex gap-2">
              <Input
                type="color"
                aria-label={t('admin.accentColorPickerAria')}
                value={accentColor}
                onChange={(e) => setDraftAccent(e.target.value)}
                className="h-9 w-12 cursor-pointer p-1"
              />
              <Input
                id="eb-color"
                value={accentColor}
                onChange={(e) => setDraftAccent(e.target.value)}
                className="font-mono"
              />
            </div>
          </FormField>
          <FormField id="eb-footer" label={t('admin.footerTextLabel')}>
            <Input
              id="eb-footer"
              value={footerText}
              onChange={(e) => setDraftFooter(e.target.value)}
            />
          </FormField>
        </div>
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={saveBrandingMutation.isPending}>
            <Save className="size-3.5" />
            {t('admin.saveBranding')}
          </Button>
        </div>
      </form>

      <div className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <FormField id="et-flow" label={t('admin.flowLabel')}>
            <Select
              id="et-flow"
              value={selectedFlow}
              onChange={(e) => {
                setSelectedFlow(e.target.value as EmailFlowType)
                setDraftSubject(null)
                setDraftBody(null)
                setDraftEnabled(null)
                setPreviewHtml(null)
              }}
              className="w-64"
            >
              {(data?.templates ?? []).map((tpl) => {
                const flowLabel = t(`flows.${tpl.eventType}`, {
                  defaultValue: tpl.label,
                })
                return (
                  <option key={tpl.eventType} value={tpl.eventType}>
                    {tpl.isCustomized
                      ? t('admin.customFlowOption', { label: flowLabel })
                      : flowLabel}
                  </option>
                )
              })}
            </Select>
          </FormField>

          <Switch checked={enabled} onChange={setDraftEnabled} label={t('admin.sendEmailsToggle')} />
        </div>

        {currentTpl && (
          <p className="text-xs text-text-muted">
            {t('admin.availablePlaceholders')}{' '}
            {currentTpl.placeholders.map((p) => (
              <code
                key={p}
                className="mr-1.5 rounded-md bg-surface-muted px-1.5 py-0.5 font-mono text-[11px]"
              >
                {`{{${p}}}`}
              </code>
            ))}
          </p>
        )}

        <FormField id="et-subject" label={t('admin.subjectLabel')}>
          <Input
            id="et-subject"
            value={subjectTemplate}
            onChange={(e) => setDraftSubject(e.target.value)}
          />
        </FormField>

        <FormField id="et-body" label={t('admin.bodyLabel')}>
          <Textarea
            id="et-body"
            rows={5}
            value={bodyTemplate}
            onChange={(e) => setDraftBody(e.target.value)}
            className="font-mono text-xs"
          />
        </FormField>

        <div className="flex flex-wrap justify-between gap-2">
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => previewMutation.mutate()}
              disabled={previewMutation.isPending}
            >
              <Eye className="size-3.5" />
              {t('admin.preview')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!currentTpl?.isCustomized || resetTemplateMutation.isPending}
              onClick={() => resetTemplateMutation.mutate()}
            >
              <RotateCcw className="size-3.5" />
              {t('admin.resetDefault')}
            </Button>
          </div>
          <Button
            size="sm"
            disabled={saveTemplateMutation.isPending}
            onClick={() => saveTemplateMutation.mutate()}
          >
            <Save className="size-3.5" />
            {t('admin.saveTemplate')}
          </Button>
        </div>

        {previewHtml && (
          <div className="overflow-hidden rounded-2xl border border-line bg-white">
            <iframe
              title={t('admin.previewIframeTitle')}
              sandbox=""
              srcDoc={previewHtml}
              className="h-72 w-full"
            />
          </div>
        )}
      </div>
    </SettingsCard>
  )
}
