import './sidebar.css'
import { PanelLeft } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { type ReactElement, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router'
import { useSession } from '../../features/auth'
import { Avatar } from '../../shared/ui/display'
import { Tooltip } from '../../shared/ui/tooltip'
import { hasNavAccess, NAV_SECTIONS } from '../navigation'

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgent)
const SHORTCUT = IS_MAC ? '⇧⌘S' : 'Ctrl+Shift+S'

/** Only the icon rail needs names on hover; the wrapper keeps NavLink's own classes. */
function RailTip({ show, label, children }: { show: boolean; label: string; children: ReactElement }) {
  if (!show) return children
  return (
    <Tooltip content={label} side="right">
      <div>{children}</div>
    </Tooltip>
  )
}

export function Sidebar({
  onNavigate,
  collapsed,
  onToggle,
}: {
  onNavigate: () => void
  collapsed: boolean
  onToggle: () => void
}) {
  const flags = useSession()
  const { user } = flags
  const { t } = useTranslation('shell')
  const reduce = useReducedMotion()
  const toggleLabel = t(collapsed ? 'nav.expand' : 'nav.collapse')

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || !event.shiftKey || event.code !== 'KeyS') return
      event.preventDefault()
      onToggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onToggle])

  return (
    <div className="side-panel app-glass flex h-full flex-col">
      <div className="side-head flex items-center gap-2.5 px-4 pt-4 pb-3">
        <Link to="/dashboard" onClick={onNavigate} aria-label="Ktask" className="side-brand flex min-w-0 flex-1 items-center gap-2.5">
          <img src="/favicon.svg" alt="" width={34} height={34} className="rounded-full" />
          <span className="side-text leading-tight">
            <span className="block text-lg font-extrabold tracking-tight">Ktask</span>
            <span className="side-muted block text-[11px] font-semibold">by Kworks</span>
          </span>
        </Link>
        <Tooltip content={toggleLabel} shortcut={SHORTCUT} side="right">
          <button
            type="button"
            onClick={onToggle}
            aria-label={toggleLabel}
            className="side-toggle side-hover relative hidden size-10 shrink-0 place-items-center rounded-xl lg:grid"
          >
            <img src="/favicon.svg" alt="" width={32} height={32} className="side-toggle-logo rounded-full" />
            <PanelLeft className="side-toggle-icon size-5" strokeWidth={1.7} aria-hidden="true" />
          </button>
        </Tooltip>
      </div>

      <nav aria-label={t('nav.mainAria')} className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
        {NAV_SECTIONS.map((section) => {
          const items = section.items.filter((item) => hasNavAccess(item.access, flags))
          if (items.length === 0) return null
          return (
            <div key={section.labelKey} className="side-section">
              <p className="side-text side-faint px-3 pb-2 text-[11px] font-bold tracking-wide">{t(section.labelKey)}</p>
              <ul className="grid gap-1">
                {items.map(({ path, labelKey, icon: Icon }) => (
                  <li key={path}>
                    <RailTip show={collapsed} label={t(labelKey)}>
                      <NavLink
                        to={path}
                        onClick={onNavigate}
                        className={({ isActive }) =>
                          `side-link relative isolate flex h-11 items-center gap-3 rounded-2xl px-3 text-sm ${
                            isActive ? 'is-active font-bold' : 'side-hover font-medium'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive ? (
                              <motion.span
                                layoutId="side-active"
                                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 36 }}
                                className="side-active absolute inset-0 -z-10 rounded-2xl"
                              />
                            ) : null}
                            <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={isActive ? 2.1 : 1.7} />
                            <span className="side-text truncate">{t(labelKey)}</span>
                          </>
                        )}
                      </NavLink>
                    </RailTip>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </nav>

      {user ? (
        <Link
          to="/settings"
          onClick={onNavigate}
          title={collapsed ? user.displayName : undefined}
          className="side-link side-user side-hover m-3 flex items-center gap-3 rounded-xl p-2"
        >
          <span className="shrink-0 overflow-hidden rounded-full">
            <Avatar id={user.id} name={user.displayName} src={user.avatarUrl} size="sm" />
          </span>
          <span className="side-text min-w-0 leading-tight">
            <span className="block truncate text-[13px] font-bold">{user.displayName}</span>
            <span className="side-muted block truncate text-[11px]">{user.email}</span>
          </span>
        </Link>
      ) : null}
    </div>
  )
}
