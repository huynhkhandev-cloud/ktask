import { Plus } from 'lucide-react'
import { SECTION_TITLE } from './styles'

/** Questions that open in place. The answers stay in the HTML for crawlers. */
export function Faq({
  id,
  title,
  items,
}: {
  id: string
  title: string
  items: ReadonlyArray<{ question: string; answer: string }>
}) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-16" aria-labelledby={id}>
      <h2 id={id} className={SECTION_TITLE}>
        {title}
      </h2>
      <div className="mt-8 grid gap-3">
        {items.map((item) => (
          <div key={item.question} className="mk-reveal">
            <details className="mk-faq lg rounded-[24px]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 font-bold">
                {item.question}
                <Plus aria-hidden="true" className="mk-faq-icon size-5 shrink-0 text-accent transition-[rotate] duration-300" />
              </summary>
              <p className="px-6 pb-6 leading-7 text-text-muted">{item.answer}</p>
            </details>
          </div>
        ))}
      </div>
    </section>
  )
}
