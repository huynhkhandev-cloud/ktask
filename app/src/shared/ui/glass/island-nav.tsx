import { motion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useScrollSpy } from './use-scroll-spy'

const SECTIONS = ['workflow', 'features', 'agents', 'ecosystem'] as const

/** A liquid lens slides under whichever link is hovered or being read. */
export function IslandNav() {
  const { t } = useTranslation('common')
  const [hovered, setHovered] = useState<string | null>(null)
  const active = useScrollSpy(SECTIONS)
  const lit = hovered ?? active

  return (
    <nav aria-label={t('site.nav.label')} className="flex" onPointerLeave={() => setHovered(null)}>
      {SECTIONS.map((id) => (
        <Link
          key={id}
          to={`/#${id}`}
          onPointerEnter={() => setHovered(id)}
          aria-current={active === id ? 'location' : undefined}
          className={`relative isolate rounded-full px-3 py-2 xl:px-4 text-sm font-semibold whitespace-nowrap transition-colors ${lit === id ? 'text-text' : 'text-text-muted'}`}
        >
          {lit === id ? (
            <motion.span
              layoutId="nav-lens"
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              className="lg-thumb absolute inset-0 -z-10 rounded-full"
            />
          ) : null}
          {t(`site.nav.${id}`)}
        </Link>
      ))}
    </nav>
  )
}
