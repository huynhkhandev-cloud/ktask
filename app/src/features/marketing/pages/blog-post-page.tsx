import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { Glass } from '../../../shared/ui/glass/glass'
import { MarketingLayout } from '../components/marketing-layout'
import { CtaLinks, PageHero } from '../components/page-hero'
import { Prose } from '../components/prose'
import { CTA_GLASS } from '../components/styles'
import { type BlogPost, formatPostDate } from '../content/blog'

export function BlogPostPage({ post }: { post: BlogPost }) {
  return (
    <MarketingLayout>
      <article>
        <PageHero title={post.title} lead={post.description} />
        <div className="mx-auto max-w-3xl px-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Link to="/blog" className={`${CTA_GLASS} !h-10 gap-2 !px-4`}>
              <ArrowLeft aria-hidden="true" className="size-4" />
              Blog
            </Link>
            <p className="text-sm text-text-muted">
              <time dateTime={post.date}>{formatPostDate(post.date)}</time>, {post.minutes} phút đọc
            </p>
          </div>
          <Glass className="lg-strong rounded-[32px] px-6 py-6 md:px-12 md:py-10">
            <Prose>{post.body}</Prose>
          </Glass>
        </div>
      </article>
      <aside className="mk-reveal mx-auto max-w-3xl px-4 py-12">
        <Glass className="rounded-[36px] px-6 py-12 text-center">
          <p className="text-2xl font-extrabold tracking-tight">Thử quản lý sprint trong Ktask</p>
          <p className="mx-auto mt-2 max-w-md text-text-muted">
            Backlog, bảng việc và retro trong một workspace. Gói miễn phí cho đội nhỏ.
          </p>
          <div className="mt-6 flex justify-center">
            <CtaLinks primary="Dùng thử miễn phí" />
          </div>
        </Glass>
      </aside>
    </MarketingLayout>
  )
}
