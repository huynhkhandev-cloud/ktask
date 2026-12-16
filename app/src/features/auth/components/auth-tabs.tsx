import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'

const TABS = [
  { path: '/login', label: 'login.submit' },
  { path: '/register', label: 'register.submit' },
] as const

/** Switches between signing in and registering, keeping where you were headed. */
export function AuthTabs() {
  const { t } = useTranslation('auth')
  const { pathname, search, state } = useLocation()
  if (!TABS.some((tab) => tab.path === pathname)) return null

  return (
    <nav className="lg-track mx-auto grid w-full grid-cols-2 rounded-full p-1">
      {TABS.map((tab) => {
        const current = tab.path === pathname
        return (
          <Link
            key={tab.path}
            to={{ pathname: tab.path, search }}
            state={state}
            aria-current={current ? 'page' : undefined}
            className={`relative isolate rounded-full py-2 text-center text-sm font-bold ${current ? 'text-text' : 'text-text-muted'}`}
          >
            {current ? (
              <motion.span layoutId="auth-tab" transition={{ type: 'spring', stiffness: 420, damping: 32 }} className="lg-thumb absolute inset-0 -z-10 rounded-full" />
            ) : null}
            {t(tab.label)}
          </Link>
        )
      })}
    </nav>
  )
}
