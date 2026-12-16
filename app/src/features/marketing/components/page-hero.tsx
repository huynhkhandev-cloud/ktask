import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import { CTA_PRIMARY } from './styles'

/** The opening block of a content page: one h1 whose words condense out of a blur. */
export function PageHero({
  title,
  lead,
  actions,
}: {
  title: string
  lead?: string
  actions?: ReactNode
}) {
  const words = title.split(' ')
  return (
    <section className="mx-auto max-w-5xl px-4 pt-14 pb-10 text-center md:pt-20">
      <h1 className="mx-auto max-w-4xl text-4xl leading-[1.15] font-extrabold tracking-tight text-balance md:text-6xl">
        {words.map((word, index) => (
          <Fragment key={`${word}-${index}`}>
            <span
              className={`mk-word pb-1 ${index >= words.length - 2 ? 'app-ink' : ''}`}
              style={{ animationDelay: `${index * 0.06}s` }}
            >
              {word}
            </span>
            {index < words.length - 1 ? ' ' : ''}
          </Fragment>
        ))}
      </h1>
      {lead ? (
        <p className="mk-rise mx-auto mt-5 max-w-2xl text-base leading-relaxed text-pretty text-text-muted md:text-lg">
          {lead}
        </p>
      ) : null}
      {actions ? <div className="mk-rise mt-8 flex flex-wrap justify-center gap-3">{actions}</div> : null}
    </section>
  )
}

export function CtaLinks({ primary, secondary }: { primary: string; secondary?: ReactNode }) {
  return (
    <>
      <Link to="/register" className={CTA_PRIMARY}>
        {primary}
      </Link>
      {secondary}
    </>
  )
}
