import type { FaqItem } from '../../../seo/json-ld'

export interface PricingTier {
  readonly code: string
  readonly name: string
  readonly tagline: string
  /** Whole VND per seat per month, or null when the plan has no list price. */
  readonly monthly: number | null
  /** Whole VND per seat per year. */
  readonly yearly: number | null
  readonly priceNote: string
  readonly highlight?: boolean
  readonly features: readonly string[]
}

/**
 * Mirrors the seed plans in docs/features/16-billing-platform.md. The doc marks
 * those prices as placeholders: confirm them, and keep this file in step with
 * the plans in the database, before sending ad traffic to /bang-gia.
 */
export const PRICING_TIERS: readonly PricingTier[] = [
  {
    code: 'free',
    name: 'Miễn phí',
    tagline: 'Cho đội nhỏ bắt đầu.',
    monthly: null,
    yearly: null,
    priceNote: '0 ₫, không cần thẻ',
    features: [
      'Tối đa 5 thành viên và 2 người quan sát',
      '3 dự án',
      '500 MB dung lượng',
      '50 lượt dùng trợ lý AI',
      'Nhật ký hoạt động 7 ngày',
    ],
  },
  {
    code: 'team-2026',
    name: 'Team',
    tagline: 'Cho đội cần kiểm thử, tự động hoá và tích hợp.',
    monthly: 150_000,
    yearly: 1_500_000,
    priceNote: 'mỗi thành viên, tối thiểu 2 thành viên',
    highlight: true,
    features: [
      '20 dự án và 10 người quan sát',
      '2 GB dung lượng mỗi thành viên',
      '200 lượt dùng trợ lý AI mỗi thành viên',
      'Quản lý kiểm thử, tự động hoá, webhook và tích hợp',
      'Kết nối MCP cho trợ lý AI',
      'Nhật ký hoạt động 90 ngày',
    ],
  },
  {
    code: 'business-2026',
    name: 'Business',
    tagline: 'Cho tổ chức cần đo hiệu suất và lưu vết lâu dài.',
    monthly: 300_000,
    yearly: 3_000_000,
    priceNote: 'mỗi thành viên, tối thiểu 2 thành viên',
    features: [
      'Mọi tính năng của gói Team',
      '50 người quan sát',
      '10 GB dung lượng mỗi thành viên',
      '1.000 lượt dùng trợ lý AI mỗi thành viên',
      'KPI và đánh giá hiệu suất',
      'Nhật ký hoạt động 365 ngày',
    ],
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    tagline: 'Cho nhu cầu riêng về quy mô và tuân thủ.',
    monthly: null,
    yearly: null,
    priceNote: 'theo hợp đồng',
    features: ['Không giới hạn dự án, thành viên và dung lượng', 'Mọi tính năng', 'Nhật ký hoạt động không giới hạn'],
  },
]

export const PRICING_FAQ: readonly FaqItem[] = [
  {
    question: 'Gói miễn phí có giới hạn thời gian không?',
    answer: 'Không. Gói miễn phí dùng được lâu dài trong các giới hạn nêu trên, bạn chỉ trả tiền khi cần thêm.',
  },
  {
    question: 'Tôi trả tiền theo cách nào?',
    answer: 'Bạn thanh toán bằng chuyển khoản ngân hàng qua mã QR. Hoá đơn được lưu trong mục Thanh toán của workspace.',
  },
  {
    question: 'Giá được tính theo thành viên hay theo workspace?',
    answer: 'Gói Team và Business tính theo số thành viên mỗi tháng hoặc mỗi năm, tối thiểu 2 thành viên.',
  },
  {
    question: 'Khi gói hết hạn thì dữ liệu của tôi ra sao?',
    answer: 'Workspace quay về giới hạn của gói miễn phí. Dữ liệu của bạn vẫn được giữ, bạn chỉ không thêm được khi vượt giới hạn.',
  },
]

export function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')} ₫`
}
