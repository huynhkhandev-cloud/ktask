import { Check } from 'lucide-react'
import { Link } from 'react-router'
import { Glass } from '../../../shared/ui/glass/glass'
import { MarketingLayout } from '../components/marketing-layout'
import { PageHero } from '../components/page-hero'
import { CTA_GLASS, CTA_PRIMARY } from '../components/styles'
import { Faq } from '../components/ui'
import { formatVnd, PRICING_FAQ, PRICING_TIERS, type PricingTier } from '../content/pricing'

export function PricingPage() {
  return (
    <MarketingLayout>
      <PageHero
        title="Bảng giá đơn giản, tính theo thành viên"
        lead="Bắt đầu miễn phí cho đội nhỏ. Nâng cấp khi đội cần thêm dự án, dung lượng và tính năng."
      />
      <section className="mx-auto max-w-6xl px-4 py-8" aria-label="Các gói">
        <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {PRICING_TIERS.map((tier) => (
            <li key={tier.code} className="mk-reveal">
              <div className={`h-full transition-transform duration-300 hover:-translate-y-1.5 ${tier.highlight ? 'mk-rim' : 'p-[2px]'}`}>
                <TierCard tier={tier} />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-center text-sm text-text-muted">
          Giá chưa bao gồm thuế. Thanh toán bằng chuyển khoản ngân hàng, tiền tệ VND.
        </p>
      </section>

      <Faq id="faq" title="Câu hỏi về giá" items={PRICING_FAQ} />
    </MarketingLayout>
  )
}

function TierCard({ tier }: { tier: PricingTier }) {
  return (
    <Glass className={`flex h-full flex-col rounded-[28px] p-6 ${tier.highlight ? 'lg-strong' : ''}`}>
      <h2 className="text-lg font-bold">{tier.name}</h2>
      <p className="mt-1 min-h-10 text-sm leading-5 text-text-muted">{tier.tagline}</p>
      <p className="mt-5 text-3xl font-extrabold tracking-tight">
        {tier.monthly === null ? (tier.code === 'free' ? '0 ₫' : 'Liên hệ') : formatVnd(tier.monthly)}
        {tier.monthly !== null ? <span className="text-base font-semibold text-text-muted"> / tháng</span> : null}
      </p>
      <p className="mt-1 text-sm text-text-muted">{tier.priceNote}</p>
      {tier.yearly !== null ? (
        <p className="mt-1 text-sm text-text-muted">hoặc {formatVnd(tier.yearly)} mỗi năm</p>
      ) : null}
      {tier.code === 'enterprise' ? null : (
        <Link to="/register" className={`mt-6 ${tier.highlight ? CTA_PRIMARY : CTA_GLASS}`}>
          {tier.monthly === null ? 'Bắt đầu miễn phí' : 'Dùng thử gói này'}
        </Link>
      )}
      <ul className="mt-6 space-y-2.5 border-t border-line pt-6 text-sm leading-6">
        {tier.features.map((feature) => (
          <li key={feature} className="flex gap-2">
            <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-accent" strokeWidth={2.4} />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
    </Glass>
  )
}
