import { Link } from 'react-router'
import { MarketingLayout } from '../components/marketing-layout'
import { PageHero } from '../components/page-hero'
import { formatVnd, PRICING_FAQ, PRICING_TIERS, type PricingTier } from '../content/pricing'

export function PricingPage() {
  return (
    <MarketingLayout>
      <PageHero
        title="Bảng giá đơn giản, tính theo thành viên"
        lead="Bắt đầu miễn phí cho đội nhỏ. Nâng cấp khi đội cần thêm dự án, dung lượng và tính năng."
      />
      <section className="mx-auto max-w-6xl px-4 py-16" aria-label="Các gói">
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {PRICING_TIERS.map((tier) => (
            <TierCard key={tier.code} tier={tier} />
          ))}
        </div>
        <p className="mt-8 text-sm text-text-muted">
          Giá chưa bao gồm thuế. Thanh toán bằng chuyển khoản ngân hàng, tiền tệ VND.
        </p>
      </section>

      <section className="mx-auto max-w-3xl px-4 pb-20" aria-labelledby="faq">
        <h2 id="faq" className="text-3xl font-extrabold tracking-tight">Câu hỏi về giá</h2>
        <dl className="mt-8 divide-y divide-line">
          {PRICING_FAQ.map((item) => (
            <div key={item.question} className="py-5">
              <dt className="font-semibold">{item.question}</dt>
              <dd className="mt-2 leading-7 text-text-muted">{item.answer}</dd>
            </div>
          ))}
        </dl>
      </section>
    </MarketingLayout>
  )
}

function TierCard({ tier }: { tier: PricingTier }) {
  const cta = tier.code === 'enterprise' ? null : (
    <Link
      to="/register"
      className={`mt-6 inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-semibold transition-transform hover:-translate-y-0.5 active:scale-[0.97] ${
        tier.highlight
          ? 'bg-[var(--cta)] text-white'
          : 'border border-line hover:bg-surface-muted'
      }`}
    >
      {tier.monthly === null ? 'Bắt đầu miễn phí' : 'Dùng thử gói này'}
    </Link>
  )
  return (
    <div
      className={`flex flex-col rounded-2xl border p-6 ${
        tier.highlight ? 'border-accent bg-surface shadow-lg' : 'border-line bg-surface'
      }`}
    >
      <h3 className="text-lg font-bold">{tier.name}</h3>
      <p className="mt-1 min-h-10 text-sm leading-5 text-text-muted">{tier.tagline}</p>
      <p className="mt-5 text-3xl font-extrabold tracking-tight">
        {tier.monthly === null ? (tier.code === 'free' ? '0 ₫' : 'Liên hệ') : formatVnd(tier.monthly)}
        {tier.monthly !== null ? <span className="text-base font-semibold text-text-muted"> / tháng</span> : null}
      </p>
      <p className="mt-1 text-sm text-text-muted">{tier.priceNote}</p>
      {tier.yearly !== null ? (
        <p className="mt-1 text-sm text-text-muted">hoặc {formatVnd(tier.yearly)} mỗi năm</p>
      ) : null}
      {cta}
      <ul className="mt-6 space-y-2.5 border-t border-line pt-6 text-sm leading-6">
        {tier.features.map((feature) => (
          <li key={feature} className="flex gap-2">
            <span aria-hidden="true" className="text-accent-strong">✓</span>
            <span>{feature}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
