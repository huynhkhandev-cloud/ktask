import { MarketingLayout } from '../components/marketing-layout'
import { PageHero } from '../components/page-hero'
import type { LegalDocument } from '../content/legal'

export function LegalPage({ document }: { document: LegalDocument }) {
  return (
    <MarketingLayout>
      <PageHero title={document.title} lead={`Cập nhật lần cuối: ${document.updated}`} />
      <article className="mx-auto max-w-3xl px-4 py-12">
        <p className="text-base leading-8 text-text-muted">{document.intro}</p>
        {document.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="mt-10 mb-3 text-xl font-bold tracking-tight">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="my-3 text-base leading-8">{paragraph}</p>
            ))}
          </section>
        ))}
      </article>
    </MarketingLayout>
  )
}
