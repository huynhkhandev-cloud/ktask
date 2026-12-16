import { Link } from 'react-router'
import { CtaLinks, PageHero } from '../components/page-hero'
import { MarketingLayout } from '../components/marketing-layout'
import { SOLUTIONS, type Solution } from '../content/solutions'

export function SolutionPage({ solution }: { solution: Solution }) {
  const others = SOLUTIONS.filter((item) => item.slug !== solution.slug)
  return (
    <MarketingLayout>
      <PageHero
        title={solution.heading}
        lead={solution.lead}
        actions={
          <CtaLinks
            primary="Dùng thử miễn phí"
            secondary={
              <Link
                to="/bang-gia"
                className="inline-flex h-12 items-center rounded-full border border-line px-7 text-sm font-semibold transition-colors hover:bg-surface-muted"
              >
                Xem bảng giá
              </Link>
            }
          />
        }
      />

      <section className="mx-auto max-w-6xl px-4 py-16" aria-labelledby="benefits">
        <h2 id="benefits" className="max-w-2xl text-3xl font-extrabold tracking-tight text-balance">
          Những gì đội của bạn nhận được
        </h2>
        <div className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {solution.benefits.map((benefit) => (
            <div key={benefit.title} className="border-t border-line pt-5">
              <h3 className="text-lg font-bold">{benefit.title}</h3>
              <p className="mt-2 leading-7 text-text-muted">{benefit.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-surface-muted" aria-labelledby="steps">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 id="steps" className="text-3xl font-extrabold tracking-tight">Bắt đầu trong ba bước</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {solution.steps.map((step, index) => (
              <li key={step.title} className="rounded-2xl bg-surface p-6 shadow-sm">
                <span className="text-sm font-bold text-accent-strong">Bước {index + 1}</span>
                <h3 className="mt-2 text-lg font-bold">{step.title}</h3>
                <p className="mt-2 leading-7 text-text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-16" aria-labelledby="faq">
        <h2 id="faq" className="text-3xl font-extrabold tracking-tight">Câu hỏi thường gặp</h2>
        <dl className="mt-8 divide-y divide-line">
          {solution.faq.map((item) => (
            <div key={item.question} className="py-5">
              <dt className="font-semibold">{item.question}</dt>
              <dd className="mt-2 leading-7 text-text-muted">{item.answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-t border-line">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-balance">Giao đúng sprint bạn đã lên kế hoạch.</h2>
          <div className="mt-8 flex justify-center">
            <CtaLinks primary="Tạo tài khoản miễn phí" />
          </div>
          <p className="mt-10 text-sm text-text-muted">
            Xem thêm:{' '}
            {others.map((item, index) => (
              <span key={item.slug}>
                {index > 0 ? ', ' : ''}
                <Link to={`/giai-phap/${item.slug}`} className="font-medium text-accent-strong underline underline-offset-4">
                  {item.navLabel}
                </Link>
              </span>
            ))}
          </p>
        </div>
      </section>
    </MarketingLayout>
  )
}
