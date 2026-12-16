import { motion } from 'motion/react'
import { Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useTheme } from '../../lib/use-theme'

const STARS = ['top-[7px] left-[10px]', 'top-[17px] left-[18px]', 'top-[9px] left-[24px]']

/** A day and night switch: the sun rolls across the sky and becomes the moon. */
export function ThemeSwitch() {
  const { t } = useTranslation('common')
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={t('theme.switchToDark')}
      onClick={toggle}
      className={`relative h-9 w-16 shrink-0 overflow-hidden rounded-full shadow-[inset_0_2px_5px_rgb(0_0_0/0.28),0_1px_0_rgb(255_255_255/0.5)] ${dark ? 'bg-gradient-to-br from-[#0b1230] to-[#2b3a72]' : 'bg-gradient-to-br from-[#4fb3ff] to-[#bfe6ff]'}`}
    >
      {dark
        ? STARS.map((star) => (
            <span key={star} aria-hidden="true" className={`absolute size-[2px] rounded-full bg-white ${star}`} />
          ))
        : (
            <span aria-hidden="true" className="absolute right-[7px] bottom-[7px] h-2.5 w-5 rounded-full bg-white/90 shadow-[-6px_3px_0_-2px_rgb(255_255_255/0.75)]" />
          )}
      <motion.span
        initial={false}
        animate={{ x: dark ? 28 : 0, rotate: dark ? 360 : 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        className={`absolute top-[3px] left-[3px] grid size-[30px] place-items-center rounded-full shadow-[0_3px_8px_rgb(0_0_0/0.35),inset_0_1px_1px_rgb(255_255_255/0.9)] ${dark ? 'bg-gradient-to-b from-[#f4f6ff] to-[#c3cbe8] text-[#2b3a72]' : 'bg-gradient-to-b from-[#fff3b0] to-[#ffb020] text-[#a35200]'}`}
      >
        {dark ? <Moon className="size-4" aria-hidden="true" /> : <Sun className="size-4" aria-hidden="true" />}
      </motion.span>
    </button>
  )
}
