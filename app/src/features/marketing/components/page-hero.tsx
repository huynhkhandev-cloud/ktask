import type { ReactNode } from 'react'
import { Link } from 'react-router'

/** The opening block of a content page: one h1 and a line under it. */
export function PageHero({
  title,
  lead,
  actions,
}: {
  title: string
  lead?: string
  actions?: ReactNode
}) {
  return (
    <section className="border-b border-line">
      <div className="mx-auto max-w-4xl px-4 py-16 md:py-24">
        <h1 className="text-4xl leading-[1.12] font-extrabold tracking-tight text-balance md:text-5xl">
          {title}
        </h1>
        {lead ? (
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-text-muted">{lead}</p>
        ) : null}
        {actions ? <div className="mt-8 flex flex-wrap gap-3">{actions}</div> : null}
      </div>
    </section>
  )
}

export function CtaLinks({ primary, secondary }: { primary: string; secondary?: ReactNode }) {
  return (
    <>
      <Link
        to="/register"
        className="inline-flex h-12 items-center rounded-full bg-[var(--cta)] px-7 text-sm font-semibold whitespace-nowrap text-white transition-transform hover:-translate-y-0.5 active:scale-[0.97]"
      >
        {primary}
      </Link>
      {secondary}
    </>
  )
}
