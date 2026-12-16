import { zodResolver } from '@hookform/resolvers/zod'
import { type UpdateProfileInput, updateProfileSchema } from '@ktask/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Camera, MailCheck, Upload, User } from 'lucide-react'
import { useRef } from 'react'
import { useForm } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Avatar, Badge, Banner } from '../../../shared/ui/display'
import { FormField, Input } from '../../../shared/ui/form-controls'
import { SettingsCard } from '../../../shared/ui/settings-card'
import { authApi, authKeys, useSession } from '../../auth'
import { workspacesApi } from '../api/workspaces-api'

export function ProfileSettingsPanel() {
  const { t } = useTranslation('workspaces')
  const { user } = useSession()
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const form = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    values: { displayName: user?.displayName ?? '' },
  })

  const profileMutation = useMutation({
    mutationFn: (values: UpdateProfileInput) => workspacesApi.updateProfile(values),
    onSuccess: (updated) => {
      queryClient.setQueryData(authKeys.me, updated)
    },
  })

  const avatarMutation = useMutation({
    mutationFn: (file: File) => workspacesApi.uploadAvatar(file),
    onSuccess: (updated) => {
      queryClient.setQueryData(authKeys.me, updated)
    },
  })

  const resendVerifyMutation = useMutation({
    mutationFn: () => authApi.resendVerification(),
  })

  if (!user) return null

  return (
    <>
        {!user.emailVerified && (
          <Banner tone="warning">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>
                <Trans
                  i18nKey="profile.emailNotVerified"
                  ns="workspaces"
                  values={{ email: user.email }}
                  components={{ strong: <strong /> }}
                />
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={resendVerifyMutation.isPending}
                onClick={() => resendVerifyMutation.mutate()}
              >
                <MailCheck className="size-3.5" aria-hidden="true" />
                {resendVerifyMutation.isSuccess
                  ? t('profile.verificationSent')
                  : t('profile.resendVerification')}
              </Button>
            </div>
          </Banner>
        )}

        {avatarMutation.error && (
          <Banner tone="error">{translateApiError(avatarMutation.error, t)}</Banner>
        )}
        {profileMutation.error && (
          <Banner tone="error">{translateApiError(profileMutation.error, t)}</Banner>
        )}
        {profileMutation.isSuccess && (
          <Banner tone="success">{t('profile.updatedBanner')}</Banner>
        )}


      <section className="overflow-hidden rounded-3xl border border-line bg-surface">
        <div aria-hidden="true" className="h-24 bg-gradient-to-r from-[#ff9a52] via-[#ff4b0b] to-[#b83200]" />
        <div className="flex flex-wrap items-end gap-4 px-5 pb-5">
          <div className="relative -mt-9 rounded-full bg-surface p-1">
            <Avatar id={user.id} name={user.displayName} src={user.avatarUrl} size="lg" />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) avatarMutation.mutate(file)
                  event.target.value = ''
                }}
              />
              <button
                type="button"
                aria-label={t('profile.uploadAvatar')}
                disabled={avatarMutation.isPending}
                onClick={() => fileInputRef.current?.click()}
                className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full bg-[#d63a00] text-white shadow disabled:opacity-60"
              >
                <Camera className="size-3.5" aria-hidden="true" />
              </button>
          </div>
          <div className="grid min-w-0 flex-1 gap-0.5 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-lg font-extrabold tracking-tight">{user.displayName}</p>
              <Badge tone="neutral">@{user.username}</Badge>
              {user.isPlatformAdmin && <Badge tone="accent">{t('profile.platformAdmin')}</Badge>}
            </div>
            <p className="truncate text-xs text-text-muted">{user.email}</p>
          </div>
          <Button variant="secondary" size="sm" disabled={avatarMutation.isPending} onClick={() => fileInputRef.current?.click()}>
            <Upload className="size-3.5" aria-hidden="true" />
            {avatarMutation.isPending ? t('profile.uploadingAvatar') : t('profile.uploadAvatar')}
          </Button>
        </div>
      </section>

      <SettingsCard icon={User} title={t('profile.heading')}>
        <form
          onSubmit={form.handleSubmit((values) => profileMutation.mutate(values))}
          className="grid items-end gap-3 sm:grid-cols-[1fr_auto]"
          noValidate
        >
          <FormField
            id="profile-display-name"
            label={t('profile.displayNameLabel')}
            error={form.formState.errors.displayName?.message}
          >
            <Input
              id="profile-display-name"
              type="text"
              {...form.register('displayName')}
            />
          </FormField>
          <div>
            <Button type="submit" disabled={profileMutation.isPending}>
              {profileMutation.isPending
                ? t('profile.saving')
                : t('profile.saveProfile')}
            </Button>
          </div>
        </form>
      </SettingsCard>
    </>
  )
}
