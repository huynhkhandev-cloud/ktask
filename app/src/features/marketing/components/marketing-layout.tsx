import { motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Glass } from '../../../shared/ui/glass/glass'
import { ThemeSwitch } from '../../../shared/ui/glass/theme-switch'
import { Wallpaper } from '../../../shared/ui/glass/wallpaper'
import { SOLUTIONS } from '../content/solutions'
import { CTA_PRIMARY } from './styles'

const NAV = [
  { to: `/giai-phap/${SOLUTIONS[0].slug}`, match: '/giai-phap', label: 'Giải pháp', wide: true },
  { to: '/bang-gia', match: '/bang-gia', label: 'Bảng giá', wide: false },
  { to: '/blog', match: '/blog', label: 'Blog', wide: false },
] as const

const LEGAL = [
  { to: '/dieu-khoan', label: 'Điều khoản sử dụng' },
  { to: '/chinh-sach-bao-mat', label: 'Chính sách bảo mật' },
] as const

const SPRING = { type: 'spring', stiffness: 260, damping: 30 } as const

/** Header and footer shared by the public pages that are not the landing. */
export function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="glass-scope relative flex min-h-dvh flex-col">
      <Wallpaper />
      <Header />
      <main className="relative flex-1 pt-20">{children}</main>
      <Footer />
    </div>
  )
}

/** Three drops of glass that flow together into one island once you scroll. */
function Header() {
  const { scrollY } = useScroll()
  const [merged, setMerged] = useState(false)
  useMotionValueEvent(scrollY, 'change', (y) => setMerged(y > 60))

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-40 px-3">
      <div className={`mx-auto flex max-w-6xl items-center ${merged ? 'justify-center gap-1.5' : 'justify-between gap-2'}`}>
        <motion.div layout="position" transition={SPRING} className="pointer-events-auto">
          <Glass className="lg-strong flex h-14 items-center rounded-full px-2.5 sm:pr-5">
            <Link to="/" aria-label="Ktask, về trang chủ" className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight">
              <img src="/favicon.svg" alt="" width={36} height={36} className="rounded-full" />
              <span className="hidden leading-none sm:block">
                Ktask
                <span className="mt-1 block text-[10px] font-semibold text-text-muted">by Kworks</span>
              </span>
            </Link>
          </Glass>
        </motion.div>
        <motion.div layout="position" transition={SPRING} className="pointer-events-auto">
          <Glass className="lg-strong flex h-14 items-center rounded-full px-1.5">
            <Nav />
          </Glass>
        </motion.div>
        <motion.div layout="position" transition={SPRING} className="pointer-events-auto">
          <Glass className="lg-strong flex h-14 items-center gap-2 rounded-full px-2">
            <span className="hidden md:block">
              <ThemeSwitch />
            </span>
            <Link to="/login" className="hidden px-2 text-sm font-semibold whitespace-nowrap lg:block">
              Đăng nhập
            </Link>
            <Link to="/register" className={`${CTA_PRIMARY} !h-10 !px-4 sm:!px-5`}>
              Dùng thử<span className="hidden sm:inline">&nbsp;miễn phí</span>
            </Link>
          </Glass>
        </motion.div>
      </div>
    </header>
  )
}

/** A liquid lens slides under whichever link is hovered or being read. */
function Nav() {
  const { pathname } = useLocation()
  const [hovered, setHovered] = useState<string | null>(null)
  const active = NAV.find((item) => pathname.startsWith(item.match))?.match ?? null
  const lit = hovered ?? active

  return (
    <nav aria-label="Chính" className="flex" onPointerLeave={() => setHovered(null)}>
      {NAV.map((item) => (
        <Link
          key={item.match}
          to={item.to}
          onPointerEnter={() => setHovered(item.match)}
          aria-current={active === item.match ? 'page' : undefined}
          className={`relative isolate rounded-full px-2.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors sm:px-4 ${item.wide ? 'hidden md:block' : ''} ${lit === item.match ? 'text-text' : 'text-text-muted'}`}
        >
          {lit === item.match ? (
            <motion.span
              layoutId="marketing-lens"
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              className="lg-thumb absolute inset-0 -z-10 rounded-full"
            />
          ) : null}
          {item.label}
        </Link>
      ))}
    </nav>
  )
}

function Footer() {
  return (
    <footer className="relative overflow-hidden px-4 pt-10">
      <Glass className="mx-auto grid max-w-6xl gap-10 rounded-[32px] px-7 py-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <p className="text-lg font-extrabold tracking-tight">Ktask</p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-text-muted">
            Backlog, bảng việc, kiểm thử và wiki trong một workspace cho đội phát triển phần mềm.
          </p>
          <p className="mt-4 text-xs text-text-muted">Ktask by Kworks</p>
        </div>
        <FooterColumn title="Giải pháp">
          {SOLUTIONS.map((solution) => (
            <FooterLink key={solution.slug} to={`/giai-phap/${solution.slug}`}>
              {solution.navLabel}
            </FooterLink>
          ))}
        </FooterColumn>
        <FooterColumn title="Tìm hiểu">
          <FooterLink to="/bang-gia">Bảng giá</FooterLink>
          <FooterLink to="/blog">Blog</FooterLink>
          <FooterLink to="/login">Đăng nhập</FooterLink>
        </FooterColumn>
        <FooterColumn title="Pháp lý">
          {LEGAL.map((item) => (
            <FooterLink key={item.to} to={item.to}>
              {item.label}
            </FooterLink>
          ))}
        </FooterColumn>
      </Glass>
      <p aria-hidden="true" className="mk-ghost mk-reveal mt-6 text-center text-[24vw] leading-[1.05] font-extrabold">
        Ktask
      </p>
    </footer>
  )
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <nav aria-label={title}>
      <p className="text-sm font-bold">{title}</p>
      <div className="mt-3 flex flex-col gap-2 text-sm text-text-muted">{children}</div>
    </nav>
  )
}

function FooterLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="transition-colors hover:text-text">
      {children}
    </Link>
  )
}
