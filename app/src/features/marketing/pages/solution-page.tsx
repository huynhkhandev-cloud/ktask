import { Check, Gauge, Layers, Sparkles, Users } from 'lucide-react'
import { Link } from 'react-router'
import { Glass } from '../../../shared/ui/glass/glass'
import { MacWindow } from '../../../shared/ui/glass/mac-window'
import backlogShot from '../../../assets/screens/backlog.jpg'
import boardShot from '../../../assets/screens/board.jpg'
import { MarketingLayout } from '../components/marketing-layout'
import { CtaLinks, PageHero } from '../components/page-hero'
import { CTA_GLASS, SECTION_TITLE, TILE, TILE_HUES } from '../components/styles'
import { Faq } from '../components/ui'
import { SOLUTIONS, type Solution } from '../content/solutions'

const ICONS = [Layers, Gauge, Users, Sparkles, Check] as const
// An asymmetric six column grid: 4+2, then 2+4, then repeat.
const SPANS = ['md:col-span-4', 'md:col-span-2', 'md:col-span-2', 'md:col-span-4'] as const

/** Real product screenshots, only where one shows what the page talks about. */
const SHOTS: Record<string, { src: string; title: string; alt: string }> = {
  'quan-ly-du-an-scrum': {
    src: backlogShot,
    title: 'Backlog',
    alt: 'Backlog của sprint trong Ktask với độ ưu tiên và story point',
  },
  'bang-kanban-quan-ly-cong-viec': {
    src: boardShot,
    title: 'Bảng Kanban',
    alt: 'Bảng Kanban trong Ktask với các cột To Do, In Progress và In Review',
  },
}

export function SolutionPage({ solution }: { solution: Solution }) {
  const others = SOLUTIONS.filter((item) => item.slug !== solution.slug)
  const shot = SHOTS[solution.slug]
  return (
    <MarketingLayout>
      <PageHero
        title={solution.heading}
        lead={solution.lead}
        actions={
          <CtaLinks
            primary="Dùng thử miễn phí"
            secondary={
              <Link to="/bang-gia" className={CTA_GLASS}>
                Xem bảng giá
              </Link>
            }
          />
        }
      />

      {shot ? (
        <div className="mk-reveal mx-auto max-w-5xl px-4">
          <MacWindow title={shot.title}>
            <img src={shot.src} alt={shot.alt} width={1150} height={640} className="block h-auto w-full" />
          </MacWindow>
        </div>
      ) : null}

      <section className="mx-auto max-w-6xl px-4 py-20" aria-labelledby="benefits">
        <h2 id="benefits" className={`max-w-2xl ${SECTION_TITLE}`}>
          Những gì đội của bạn nhận được
        </h2>
        <ul className="mt-10 grid gap-4 md:grid-cols-6">
          {solution.benefits.map((benefit, index) => {
            const Icon = ICONS[index % ICONS.length]
            return (
              <li key={benefit.title} className={`mk-reveal ${SPANS[index % SPANS.length]}`}>
                <Glass className="h-full rounded-[28px] p-7 transition-transform duration-300 hover:-translate-y-1">
                  <span className={`${TILE} ${TILE_HUES[index % TILE_HUES.length]}`}>
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <h3 className="mt-7 text-xl font-bold">{benefit.title}</h3>
                  <p className="mt-2 max-w-md leading-7 text-text-muted">{benefit.body}</p>
                </Glass>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-8" aria-labelledby="steps">
        <h2 id="steps" className={SECTION_TITLE}>
          Bắt đầu trong ba bước
        </h2>
        <ol className="mt-8 grid gap-4">
          {solution.steps.map((step, index) => (
            <li key={step.title} className="mk-reveal">
              <Glass className="flex gap-5 rounded-[28px] p-6">
                <span className={`${TILE} ${TILE_HUES[index % TILE_HUES.length]} text-lg font-extrabold`} aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-lg font-bold">{step.title}</h3>
                  <p className="mt-1 leading-7 text-text-muted">{step.body}</p>
                </div>
              </Glass>
            </li>
          ))}
        </ol>
      </section>

      <Faq id="faq" title="Câu hỏi thường gặp" items={solution.faq} />

      <section className="mk-reveal mx-auto max-w-4xl px-4 py-12">
        <Glass className="rounded-[40px] px-6 py-14 text-center">
          <h2 className={`mx-auto max-w-xl ${SECTION_TITLE}`}>Giao đúng sprint bạn đã lên kế hoạch.</h2>
          <div className="mt-8 flex justify-center">
            <CtaLinks primary="Tạo tài khoản miễn phí" />
          </div>
          <p className="mt-8 text-sm text-text-muted">
            Xem thêm:{' '}
            {others.map((item, index) => (
              <span key={item.slug}>
                {index > 0 ? ', ' : ''}
                <Link to={`/giai-phap/${item.slug}`} className="font-bold text-accent-strong underline underline-offset-4">
                  {item.navLabel}
                </Link>
              </span>
            ))}
          </p>
        </Glass>
      </section>
    </MarketingLayout>
  )
}
