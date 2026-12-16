import { Link, useParams } from 'react-router'
import { Seo } from '../../seo/seo'
import { MarketingLayout } from './components/marketing-layout'
import { PageHero } from './components/page-hero'
import { findPost } from './content/blog'
import {
  BLOG_META,
  postMeta,
  PRICING_META,
  PRIVACY_META,
  solutionMeta,
  TERMS_META,
} from './content/page-meta'
import { PRIVACY, TERMS } from './content/legal'
import { findSolution } from './content/solutions'
import { BlogIndexPage } from './pages/blog-index-page'
import { BlogPostPage } from './pages/blog-post-page'
import { LegalPage } from './pages/legal-page'
import { PricingPage } from './pages/pricing-page'
import { SolutionPage } from './pages/solution-page'

/** A slug that matches nothing. The web server already answers such paths with a 404. */
function MissingPage() {
  return (
    <MarketingLayout>
      <Seo
        page={{ path: '/', title: 'Không tìm thấy trang | Ktask', description: 'Trang này không tồn tại.', noindex: true }}
      />
      <PageHero
        title="Không tìm thấy trang này"
        lead="Đường dẫn có thể đã đổi hoặc không còn tồn tại."
        actions={
          <Link to="/" className="inline-flex h-12 items-center rounded-full border border-line px-7 text-sm font-semibold hover:bg-surface-muted">
            Về trang chủ
          </Link>
        }
      />
    </MarketingLayout>
  )
}

/** The route components of the public pages. Each pairs a page with its head tags. */
export function PricingRoute() {
  return (
    <>
      <Seo page={PRICING_META} />
      <PricingPage />
    </>
  )
}

export function TermsRoute() {
  return (
    <>
      <Seo page={TERMS_META} />
      <LegalPage document={TERMS} />
    </>
  )
}

export function PrivacyRoute() {
  return (
    <>
      <Seo page={PRIVACY_META} />
      <LegalPage document={PRIVACY} />
    </>
  )
}

export function BlogIndexRoute() {
  return (
    <>
      <Seo page={BLOG_META} />
      <BlogIndexPage />
    </>
  )
}

export function BlogPostRoute() {
  const post = findPost(useParams().slug ?? '')
  if (!post) return <MissingPage />
  return (
    <>
      <Seo page={postMeta(post)} />
      <BlogPostPage post={post} />
    </>
  )
}

export function SolutionRoute() {
  const solution = findSolution(useParams().slug ?? '')
  if (!solution) return <MissingPage />
  return (
    <>
      <Seo page={solutionMeta(solution)} />
      <SolutionPage solution={solution} />
    </>
  )
}
