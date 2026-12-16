import { Link } from 'react-router'
import { MarketingLayout } from '../components/marketing-layout'
import { CtaLinks } from '../components/page-hero'
import { Prose } from '../components/prose'
import { type BlogPost, formatPostDate } from '../content/blog'

export function BlogPostPage({ post }: { post: BlogPost }) {
  return (
    <MarketingLayout>
      <article className="mx-auto max-w-3xl px-4 py-12 md:py-16">
        <nav aria-label="Đường dẫn" className="text-sm text-text-muted">
          <Link to="/blog" className="hover:text-text">Blog</Link>
        </nav>
        <h1 className="mt-4 text-4xl leading-[1.15] font-extrabold tracking-tight text-balance md:text-5xl">
          {post.title}
        </h1>
        <p className="mt-4 text-sm text-text-muted">
          <time dateTime={post.date}>{formatPostDate(post.date)}</time> · {post.minutes} phút đọc
        </p>
        <div className="mt-6">
          <Prose>{post.body}</Prose>
        </div>
        <aside className="mt-14 rounded-2xl border border-line bg-surface-muted p-8 text-center">
          <p className="text-xl font-extrabold tracking-tight">Thử quản lý sprint trong Ktask</p>
          <p className="mx-auto mt-2 max-w-md text-text-muted">Backlog, bảng việc và retro trong một workspace. Gói miễn phí cho đội nhỏ.</p>
          <div className="mt-6 flex justify-center">
            <CtaLinks primary="Dùng thử miễn phí" />
          </div>
        </aside>
      </article>
    </MarketingLayout>
  )
}
