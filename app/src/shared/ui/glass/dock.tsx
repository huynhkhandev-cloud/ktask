import {
  motion,
  type MotionValue,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react'
import { ArrowUp, Bot, LayoutGrid, LogIn, Route } from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

const ITEMS = [
  { id: 'top', Icon: ArrowUp, tile: 'from-[#94a3b8] to-[#475569]' },
  { id: 'workflow', Icon: Route, tile: 'from-[#60a5fa] to-[#2563eb]' },
  { id: 'features', Icon: LayoutGrid, tile: 'from-[#34d399] to-[#059669]' },
  { id: 'agents', Icon: Bot, tile: 'from-[#2dd4bf] to-[#0f766e]' },
] as const

/** A macOS dock whose icons swell near the pointer. On the landing page it
 * waits until you are past the hero; elsewhere it is `pinned`. */
export function Dock({ signedIn, pinned = false }: { signedIn: boolean; pinned?: boolean }) {
  const { t } = useTranslation('common')
  const mouseX = useMotionValue(Number.POSITIVE_INFINITY)
  const { scrollY } = useScroll()
  const opacity = useTransform(scrollY, [260, 460], [0, 1])
  const y = useTransform(scrollY, [260, 460], [90, 0])
  const visibility = useTransform(scrollY, (value) => (value > 260 ? 'visible' : 'hidden'))

  return (
    <motion.nav
      aria-label={t('site.dock.label')}
      style={pinned ? undefined : { opacity, y, visibility }}
      className="fixed inset-x-0 bottom-3 z-40 hidden justify-center md:flex"
    >
      <div
        onPointerMove={(event) => mouseX.set(event.clientX)}
        onPointerLeave={() => mouseX.set(Number.POSITIVE_INFINITY)}
        className="lg flex h-[68px] items-end gap-3 rounded-[24px] px-3 pb-2.5"
      >
        {ITEMS.map(({ id, Icon, tile }) => (
          <DockIcon key={id} mouseX={mouseX} label={t(`site.dock.${id}`)} tile={tile}>
            <Link to={id === 'top' ? '/' : `/#${id}`} aria-label={t(`site.dock.${id}`)} className="grid size-full place-items-center">
              <Icon className="size-1/2" aria-hidden="true" />
            </Link>
          </DockIcon>
        ))}
        <DockIcon mouseX={mouseX} label={t(signedIn ? 'site.cta.open' : 'site.dock.signIn')} tile="from-[#fb923c] to-[#d63a00]">
          <Link
            to={signedIn ? '/dashboard' : '/login'}
            aria-label={t(signedIn ? 'site.dock.open' : 'site.dock.signIn')}
            className="grid size-full place-items-center"
          >
            <LogIn className="size-1/2" aria-hidden="true" />
          </Link>
        </DockIcon>
      </div>
    </motion.nav>
  )
}

function DockIcon({
  mouseX,
  label,
  tile,
  children,
}: {
  mouseX: MotionValue<number>
  label: string
  tile: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const distance = useTransform(mouseX, (x) => {
    const box = ref.current?.getBoundingClientRect()
    return box ? x - box.x - box.width / 2 : Number.POSITIVE_INFINITY
  })
  const target = useTransform(distance, [-130, 0, 130], [48, reduce ? 48 : 76, 48])
  const size = useSpring(target, { stiffness: 320, damping: 24, mass: 0.4 })

  return (
    <motion.div
      ref={ref}
      style={{ width: size, height: size }}
      className={`group relative rounded-[28%] bg-gradient-to-b text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_6px_14px_-6px_rgb(0_0_0/0.45)] ${tile}`}
    >
      {children}
      <span
        aria-hidden="true"
        className="lg lg-strong pointer-events-none !absolute -top-10 left-1/2 -translate-x-1/2 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap text-text opacity-0 group-hover:opacity-100"
      >
        {label}
      </span>
    </motion.div>
  )
}
