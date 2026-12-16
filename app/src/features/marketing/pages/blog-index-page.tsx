import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { Glass } from '../../../shared/ui/glass/glass'
import { MarketingLayout } from '../components/marketing-layout'
import { PageHero } from '../components/page-hero'
import { POSTS, formatPostDate } from '../content/blog'
import { postPath } from '../content/page-meta'

export function BlogIndexPage() {
  return (
    <MarketingLayout>
      <PageHero
        title="Blog về Scrum, Kanban và quản lý dự án phần mềm"
        lead="Bài viết thực hành giúp đội của bạn lên kế hoạch, ước lượng và giao việc tốt hơn."
      />
      <section className="mx-auto max-w-5xl px-4 py-8" aria-label="Danh sách bài viết">
        <ul className="grid gap-5 md:grid-cols-2">
          {POSTS.map((post, index) => (
            <li key={post.slug} className={`mk-reveal ${index === 0 ? 'md:col-span-2' : ''}`}>
              <Glass className="h-full rounded-[28px] transition-transform duration-300 hover:-translate-y-1">
                <Link to={postPath(post)} className="group flex h-full flex-col rounded-[28px] p-7 md:p-8">
                  <p className="text-sm text-text-muted">
                    <time dateTime={post.date}>{formatPostDate(post.date)}</time>, {post.minutes} phút đọc
                  </p>
                  <h2 className={`mt-3 font-extrabold tracking-tight text-balance group-hover:text-accent-strong ${index === 0 ? 'text-3xl md:text-4xl' : 'text-2xl'}`}>
                    {post.title}
                  </h2>
                  <p className="mt-3 max-w-2xl leading-7 text-text-muted">{post.description}</p>
                  <span className="mt-auto inline-flex items-center gap-2 pt-6 text-sm font-bold text-accent-strong">
                    Đọc bài
                    <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </Glass>
            </li>
          ))}
        </ul>
      </section>
    </MarketingLayout>
  )
}
