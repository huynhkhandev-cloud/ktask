import { Link } from 'react-router'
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
      <section className="mx-auto max-w-3xl px-4 py-12" aria-label="Danh sách bài viết">
        <ul className="divide-y divide-line">
          {POSTS.map((post) => (
            <li key={post.slug} className="py-8 first:pt-0">
              <article>
                <p className="text-sm text-text-muted">
                  <time dateTime={post.date}>{formatPostDate(post.date)}</time> · {post.minutes} phút đọc
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-balance">
                  <Link to={postPath(post)} className="hover:text-accent-strong">{post.title}</Link>
                </h2>
                <p className="mt-3 leading-7 text-text-muted">{post.description}</p>
              </article>
            </li>
          ))}
        </ul>
      </section>
    </MarketingLayout>
  )
}
