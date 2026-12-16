import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { KWORKS_URL, KworksMark } from '../../../shared/ui/glass/kworks'
import { Glass } from '../../../shared/ui/glass/glass'
import { PrimaryLink } from '../../../shared/ui/glass/links'

export function Closing({ signedIn }: { signedIn: boolean }) {
  const { t } = useTranslation('landing')
  const reduce = useReducedMotion()
  const section = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: section, offset: ['start end', 'end end'] })
  const scale = useTransform(scrollYProgress, [0, 0.8], [reduce ? 1 : 0.55, 1])
  const rotateX = useTransform(scrollYProgress, [0, 0.8], [reduce ? 0 : 36, 0])
  const wordY = useTransform(scrollYProgress, [0.4, 1], [reduce ? '0%' : '90%', '0%'])

  return (
    <>
      <section ref={section} aria-labelledby="closing-title" className="relative px-4 py-24 [perspective:1200px]">
        <motion.div style={{ scale, rotateX }} className="mx-auto max-w-4xl">
          <Glass className="rounded-[40px] px-6 py-16 text-center">
            <h2
              id="closing-title"
              className="mx-auto max-w-xl text-3xl font-extrabold tracking-tight text-balance md:text-5xl"
            >
              {t('closing.title')}
            </h2>
            <p className="mx-auto mt-4 max-w-md text-text-muted">{t('closing.body')}</p>
            <div className="mt-8">
              <PrimaryLink to={signedIn ? '/dashboard' : '/register'}>
                {t(signedIn ? 'cta.open' : 'cta.create')}
              </PrimaryLink>
            </div>
          </Glass>
        </motion.div>
      </section>
      <footer className="relative overflow-hidden px-4 pb-28 text-center text-sm text-text-muted">
        <motion.p aria-hidden="true" style={{ y: wordY }} className="ghost-word text-[24vw] leading-[1.05] font-extrabold">
          Ktask
        </motion.p>
        <a href={KWORKS_URL} target="_blank" rel="noreferrer" className="mb-2 inline-flex items-center gap-2 font-bold text-text">
          <KworksMark className="size-5" />
          {t('ecosystem.badge')}
        </a>
        <p>© {new Date().getFullYear()} Ktask</p>
      </footer>
    </>
  )
}
