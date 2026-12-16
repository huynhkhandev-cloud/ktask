import { type MotionValue, motion, useTransform } from 'motion/react'
import { Bug, CircleCheck, Flag, FlaskConical } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Glass } from '../../../shared/ui/glass/glass'

// Where each notification lands, as a share of the screen from its centre.
const NOTES = [
  { id: 'bug', Icon: Bug, tile: 'bg-[#dc2626]', x: '-31vw', y: '-22dvh', turn: -8, from: 0.46 },
  { id: 'review', Icon: CircleCheck, tile: 'bg-[#059669]', x: '30vw', y: '-27dvh', turn: 7, from: 0.52 },
  { id: 'sprint', Icon: Flag, tile: 'bg-[#d63a00]', x: '-28vw', y: '26dvh', turn: 5, from: 0.58 },
  { id: 'test', Icon: FlaskConical, tile: 'bg-[#2563eb]', x: '28vw', y: '22dvh', turn: -6, from: 0.64 },
] as const

/** Example events from the demo project shown in the screenshot. */
export function FloatingNotes({ progress }: { progress: MotionValue<number> }) {
  return (
    <ul className="pointer-events-none absolute inset-0 z-20">
      {NOTES.map((note) => (
        <Note key={note.id} progress={progress} {...note} />
      ))}
    </ul>
  )
}

function Note({ progress, id, Icon, tile, x, y, turn, from }: (typeof NOTES)[number] & { progress: MotionValue<number> }) {
  const { t } = useTranslation('landing')
  const range = [from, from + 0.2]
  const moveX = useTransform(progress, range, ['0vw', x])
  const moveY = useTransform(progress, range, ['0dvh', y])
  const rotate = useTransform(progress, range, [0, turn])
  const scale = useTransform(progress, range, [0.3, 1])
  const opacity = useTransform(progress, [from, from + 0.1], [0, 1])

  return (
    <li className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
      <motion.div style={{ x: moveX, y: moveY, rotate, scale, opacity }}>
        <Glass className="lg-strong flex w-36 items-start gap-2 rounded-[18px] p-2.5 md:w-64 md:gap-3 md:rounded-[22px] md:p-4">
          <span className={`grid size-7 shrink-0 md:size-9 place-items-center rounded-[11px] text-white ${tile}`}>
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-xs leading-snug font-bold md:text-sm">{t(`notes.${id}.title`)}</span>
            <span className="hidden text-xs leading-relaxed text-text-muted md:block">{t(`notes.${id}.body`)}</span>
          </span>
        </Glass>
      </motion.div>
    </li>
  )
}
