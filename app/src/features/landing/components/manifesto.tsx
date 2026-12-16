import { type MotionValue, motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

/** Words light up one by one as you read down. */
export function Manifesto() {
  const { t } = useTranslation('landing')
  const ref = useRef<HTMLParagraphElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.45'] })
  const words = t('manifesto').split(' ')

  return (
    <section className="relative px-4 py-[18dvh]">
      <p ref={ref} className="mx-auto max-w-5xl text-3xl leading-[1.35] font-bold tracking-tight md:text-5xl">
        {words.map((word, index) => (
          <Lit key={`${word}-${index}`} progress={scrollYProgress} from={index / words.length} to={(index + 1) / words.length}>
            {word}
          </Lit>
        ))}
      </p>
    </section>
  )
}

function Lit({ progress, from, to, children }: { progress: MotionValue<number>; from: number; to: number; children: string }) {
  const reduce = useReducedMotion()
  const opacity = useTransform(progress, [from, to], [reduce ? 1 : 0.14, 1])
  return (
    <>
      <motion.span style={{ opacity }}>{children}</motion.span>{' '}
    </>
  )
}
