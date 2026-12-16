import { ERROR_CODES } from '@ktask/contracts'
import { Bell, Check, CreditCard, Gauge, KeyRound, Languages, Plug, User } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { PerformanceSettingsPanel } from '../features/analytics'
import { SignInMethodsPanel, useSession } from '../features/auth'
import { ApiKeysPanel, McpTokensPanel } from '../features/mcp'
import { EmailTemplatesAdminPanel, NotificationPreferencesPanel } from '../features/notifications'
import { ProfileSettingsPanel } from '../features/workspaces'
import { type AppLocale, applyDocumentLocale, writeStoredLocale } from '../shared/lib/i18n/locale'
import { Avatar, Banner } from '../shared/ui/display'
import { TrafficLights } from '../shared/ui/glass/traffic-lights'
import { SettingsCard } from '../shared/ui/settings-card'

const SECTIONS = [
  { id: 'profile', icon: User, workspaceOnly: false },
  { id: 'security', icon: KeyRound, workspaceOnly: false },
  { id: 'notifications', icon: Bell, workspaceOnly: true },
  { id: 'language', icon: Languages, workspaceOnly: false },
  { id: 'performance', icon: Gauge, workspaceOnly: true },
  { id: 'developer', icon: Plug, workspaceOnly: true },
] as const

function LanguageSection() {
  const { t, i18n } = useTranslation('common')
  const current: AppLocale = i18n.language.startsWith('en') ? 'en' : 'vi'

  const setLocale = (next: AppLocale) => {
    writeStoredLocale(next)
    applyDocumentLocale(next)
    void i18n.changeLanguage(next)
  }

  return (
    <SettingsCard icon={Languages} title={t('language.label')} description={t('language.description')}>
      <div className="grid gap-3 sm:grid-cols-2">
        {(['vi', 'en'] as const).map((locale) => {
          const selected = current === locale
          return (
            <button
              key={locale}
              type="button"
              aria-pressed={selected}
              onClick={() => setLocale(locale)}
              className={`flex items-center gap-3 rounded-2xl border bg-surface p-4 text-left transition-transform hover:-translate-y-0.5 ${selected ? 'border-accent shadow-[0_0_0_2px_var(--color-accent)]' : 'border-line'}`}
            >
              <span aria-hidden="true" className="grid size-11 place-items-center rounded-xl bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-sm font-extrabold text-white uppercase">
                {locale}
              </span>
              <span className="flex-1 text-sm font-extrabold">{t(`language.${locale}`)}</span>
              <span aria-hidden="true" className={`grid size-5 place-items-center rounded-full ${selected ? 'bg-[#d63a00] text-white' : 'border border-line'}`}>
                {selected && <Check className="size-3" />}
              </span>
            </button>
          )
        })}
      </div>
    </SettingsCard>
  )
}

export function SettingsPage() {
  const { t } = useTranslation(['shell', 'common'])
  const { user } = useSession()
  const reduce = useReducedMotion()
  const [params, setParams] = useSearchParams()
  const error = params.get('error')
  const isAdmin = user?.workspaceRole === 'WorkspaceOwner' || user?.workspaceRole === 'WorkspaceAdmin'
  const sections = SECTIONS.filter((item) => !item.workspaceOnly || user?.currentWorkspaceId)
  const developerTab = isAdmin && params.get('tab') === 'api' ? 'api' : 'mcp'
  const section = sections.find(({ id }) => id === params.get('section'))?.id ?? (error ? 'security' : 'profile')

  return (
    <div className="lg lg-strong grid min-h-[calc(100dvh-11rem)] min-w-0 overflow-hidden rounded-[28px] lg:grid-cols-[16rem_1fr]">
      <div className="flex min-w-0 flex-col gap-3 border-line bg-surface-muted p-4 max-lg:border-b lg:border-r">
        <TrafficLights />
        <h1 className="px-2 text-xl font-extrabold tracking-tight">{t('settings.title')}</h1>
        {user && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface p-2.5 max-lg:hidden">
            <Avatar id={user.id} name={user.displayName} src={user.avatarUrl} />
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold">{user.displayName}</p>
              <p className="truncate text-[11px] text-text-muted">{user.email}</p>
            </div>
          </div>
        )}
        <nav className="flex gap-1 overflow-x-auto lg:grid">
          {sections.map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={section === id ? 'page' : undefined}
              onClick={() => setParams({ section: id }, { replace: true })}
              className={`relative isolate flex shrink-0 items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs font-bold ${section === id ? '' : 'hover:bg-surface'}`}
            >
              {section === id && (
                <motion.span layoutId="account-settings-section" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 -z-10 rounded-xl bg-accent-soft" />
              )}
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-white">
                <Icon className="size-3.5" aria-hidden="true" />
              </span>
              <span className="whitespace-nowrap">{t(`settings.sections.${id}`)}</span>
            </button>
          ))}
        </nav>
        {isAdmin && (
          <Link to="/billing" className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold hover:border-accent lg:mt-auto">
            <CreditCard className="size-3.5 text-accent" aria-hidden="true" />
            {t('settings.billingLink')}
          </Link>
        )}
      </div>

      <motion.div
        key={section}
        initial={reduce ? false : { opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="flex min-w-0 flex-col gap-4 p-4 sm:p-5"
      >
        <p className="text-xs text-text-muted">{t('settings.description')}</p>
        {error === ERROR_CODES.providerAlreadyLinked && (
          <Banner tone="error">{t('errors.codes.provider_already_linked', { ns: 'common' })}</Banner>
        )}
        {section === 'profile' && <ProfileSettingsPanel />}
        {section === 'security' && <SignInMethodsPanel />}
        {section === 'notifications' && (
          <>
            <NotificationPreferencesPanel />
            <EmailTemplatesAdminPanel />
          </>
        )}
        {section === 'language' && <LanguageSection />}
        {section === 'performance' && <PerformanceSettingsPanel />}
        {section === 'developer' && (
          <>
            {isAdmin && (
              <div className="flex gap-0.5 justify-self-start self-start rounded-full bg-surface p-1">
                {(['mcp', 'api'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={developerTab === tab}
                    onClick={() => setParams({ section, tab }, { replace: true })}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${developerTab === tab ? 'bg-[#d63a00] text-white' : 'text-text-muted hover:text-text'}`}
                  >
                    {t(`settings.developerTabs.${tab}`)}
                  </button>
                ))}
              </div>
            )}
            {developerTab === 'mcp' ? <McpTokensPanel /> : <ApiKeysPanel />}
          </>
        )}
      </motion.div>
    </div>
  )
}
