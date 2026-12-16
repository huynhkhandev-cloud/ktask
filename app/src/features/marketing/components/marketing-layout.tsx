import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { SOLUTIONS } from '../content/solutions'

const NAV = [
  { to: '/bang-gia', label: 'Bảng giá' },
  { to: '/blog', label: 'Blog' },
] as const

const LEGAL = [
  { to: '/dieu-khoan', label: 'Điều khoản sử dụng' },
  { to: '/chinh-sach-bao-mat', label: 'Chính sách bảo mật' },
] as const

const LINK =
  'rounded-lg px-3 py-2 text-sm font-medium text-text-muted transition-colors hover:text-text'

/** Header and footer shared by the public pages that are not the landing. */
export function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-app-bg text-text">
      <header className="sticky top-0 z-30 border-b border-line bg-app-bg/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link to="/" aria-label="Ktask, về trang chủ" className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight">
            <img src="/favicon.svg" alt="" width={28} height={28} className="rounded-lg" />
            Ktask
          </Link>
          <nav aria-label="Chính" className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <Link key={item.to} to={item.to} className={LINK}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login" className={`${LINK} hidden sm:block`}>
              Đăng nhập
            </Link>
            <Link
              to="/register"
              className="inline-flex h-10 items-center rounded-full bg-[var(--cta)] px-5 text-sm font-semibold whitespace-nowrap text-white transition-transform hover:-translate-y-0.5 active:scale-[0.97]"
            >
              Dùng thử miễn phí
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line bg-surface-muted">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <p className="text-lg font-extrabold tracking-tight">Ktask</p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-text-muted">
              Backlog, bảng việc, kiểm thử và wiki trong một workspace cho đội phát triển phần mềm.
            </p>
            <p className="mt-4 text-xs text-text-muted">Ktask by Kworks</p>
          </div>
          <FooterColumn title="Giải pháp">
            {SOLUTIONS.map((solution) => (
              <Link key={solution.slug} to={`/giai-phap/${solution.slug}`} className="hover:text-text">
                {solution.navLabel}
              </Link>
            ))}
          </FooterColumn>
          <FooterColumn title="Tìm hiểu">
            <Link to="/bang-gia" className="hover:text-text">Bảng giá</Link>
            <Link to="/blog" className="hover:text-text">Blog</Link>
            <Link to="/login" className="hover:text-text">Đăng nhập</Link>
          </FooterColumn>
          <FooterColumn title="Pháp lý">
            {LEGAL.map((item) => (
              <Link key={item.to} to={item.to} className="hover:text-text">
                {item.label}
              </Link>
            ))}
          </FooterColumn>
        </div>
      </footer>
    </div>
  )
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <nav aria-label={title}>
      <p className="text-sm font-semibold">{title}</p>
      <div className="mt-3 flex flex-col gap-2 text-sm text-text-muted">{children}</div>
    </nav>
  )
}
