import { articleLd, breadcrumbLd, faqLd } from '../../../seo/json-ld'
import { HOME_META } from '../../../seo/home-meta'
import type { PageMeta } from '../../../seo/page-meta'
import { POSTS, type BlogPost } from './blog'
import { PRICING_FAQ } from './pricing'
import { SOLUTIONS, type Solution } from './solutions'

export const PRICING_META: PageMeta = {
  path: '/bang-gia',
  title: 'Bảng giá Ktask: gói miễn phí và gói trả phí theo thành viên',
  description:
    'Bắt đầu miễn phí cho đội nhỏ. Gói Team và Business tính theo thành viên, thanh toán bằng chuyển khoản QR. Xem chi tiết giới hạn và tính năng từng gói.',
  jsonLd: [
    faqLd(PRICING_FAQ),
    breadcrumbLd([
      { name: 'Trang chủ', path: '/' },
      { name: 'Bảng giá', path: '/bang-gia' },
    ]),
  ],
  changefreq: 'monthly',
  priority: 0.8,
}

export const TERMS_META: PageMeta = {
  path: '/dieu-khoan',
  title: 'Điều khoản sử dụng | Ktask',
  description: 'Điều khoản sử dụng dịch vụ Ktask: tài khoản, dữ liệu của bạn, thanh toán, và trách nhiệm của hai bên.',
  changefreq: 'yearly',
  priority: 0.3,
}

export const PRIVACY_META: PageMeta = {
  path: '/chinh-sach-bao-mat',
  title: 'Chính sách bảo mật | Ktask',
  description: 'Ktask thu thập dữ liệu nào, dùng vào việc gì, lưu bao lâu và bạn kiểm soát dữ liệu của mình ra sao.',
  changefreq: 'yearly',
  priority: 0.3,
}

export const BLOG_META: PageMeta = {
  path: '/blog',
  title: 'Blog Ktask: Scrum, Kanban và quản lý dự án phần mềm',
  description: 'Bài viết thực hành về Scrum, Kanban, ước lượng và cách đội phần mềm làm việc hiệu quả hơn.',
  jsonLd: [
    breadcrumbLd([
      { name: 'Trang chủ', path: '/' },
      { name: 'Blog', path: '/blog' },
    ]),
  ],
  changefreq: 'weekly',
  priority: 0.7,
}

export const solutionPath = (solution: Solution) => `/giai-phap/${solution.slug}`
export const postPath = (post: BlogPost) => `/blog/${post.slug}`

export function solutionMeta(solution: Solution): PageMeta {
  const path = solutionPath(solution)
  return {
    path,
    title: solution.seoTitle,
    description: solution.seoDescription,
    jsonLd: [
      faqLd(solution.faq),
      breadcrumbLd([
        { name: 'Trang chủ', path: '/' },
        { name: solution.navLabel, path },
      ]),
    ],
    changefreq: 'monthly',
    priority: 0.9,
  }
}

export function postMeta(post: BlogPost): PageMeta {
  const path = postPath(post)
  return {
    path,
    title: `${post.title} | Ktask`,
    description: post.description,
    type: 'article',
    publishedTime: post.date,
    modifiedTime: post.updated ?? post.date,
    jsonLd: [
      articleLd({
        title: post.title,
        description: post.description,
        path,
        publishedTime: post.date,
        modifiedTime: post.updated,
      }),
      breadcrumbLd([
        { name: 'Trang chủ', path: '/' },
        { name: 'Blog', path: '/blog' },
        { name: post.title, path },
      ]),
    ],
    changefreq: 'monthly',
    priority: 0.6,
  }
}

/** Every public page in one list: the router, the prerender and the sitemap read it. */
export function allPublicPages(): PageMeta[] {
  return [
    HOME_META,
    PRICING_META,
    ...SOLUTIONS.map(solutionMeta),
    BLOG_META,
    ...POSTS.map(postMeta),
    TERMS_META,
    PRIVACY_META,
  ]
}
