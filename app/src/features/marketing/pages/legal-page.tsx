import { Glass } from '../../../shared/ui/glass/glass'
import { MarketingLayout } from '../components/marketing-layout'
import { PageHero } from '../components/page-hero'
import type { LegalDocument } from '../content/legal'

export function LegalPage({ document }: { document: LegalDocument }) {
  return (
    <MarketingLayout>
      <PageHero title={document.title} lead={`Cập nhật lần cuối: ${document.updated}`} />
      <article className="mx-auto max-w-3xl px-4 pb-8">
        <Glass className="lg-strong rounded-[32px] px-6 py-8 md:px-12 md:py-10">
          <p className="text-base leading-8 text-text-muted">{document.intro}</p>
          {document.sections.map((section) => (
            <section key={section.heading} className="mt-8 border-t border-line pt-6">
              <h2 className="mb-3 text-xl font-bold tracking-tight">{section.heading}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="my-3 text-base leading-8">{paragraph}</p>
              ))}
            </section>
          ))}
        </Glass>
      </article>
    </MarketingLayout>
  )
}
