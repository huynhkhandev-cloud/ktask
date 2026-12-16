import type { FaqItem } from '../../../seo/json-ld'

export interface SolutionBenefit {
  readonly title: string
  readonly body: string
}

/** One keyword landing page. Adding an entry here adds a page, a route and a sitemap row. */
export interface Solution {
  readonly slug: string
  /** Short label for the footer and menus. */
  readonly navLabel: string
  /** The h1. */
  readonly heading: string
  readonly lead: string
  /** Title and description for search results, written for the query. */
  readonly seoTitle: string
  readonly seoDescription: string
  readonly benefits: readonly SolutionBenefit[]
  readonly steps: readonly SolutionBenefit[]
  readonly faq: readonly FaqItem[]
}

export const SOLUTIONS: readonly Solution[] = [
  {
    slug: 'quan-ly-du-an-scrum',
    navLabel: 'Quản lý dự án Scrum',
    heading: 'Phần mềm quản lý dự án Scrum cho đội phát triển phần mềm',
    lead: 'Backlog, sprint, ước lượng story point và retro nằm chung một chỗ. Đội lên kế hoạch, theo dõi tiến độ và giao đúng sprint đã cam kết, không cần ghép nhiều công cụ rời rạc.',
    seoTitle: 'Phần mềm quản lý dự án Scrum: backlog, sprint, retro | Ktask',
    seoDescription:
      'Ktask giúp đội Scrum quản lý backlog, lập kế hoạch sprint, ước lượng story point và họp retro trong một workspace. Giao diện tiếng Việt, dùng thử miễn phí.',
    benefits: [
      {
        title: 'Backlog có thứ tự và có ước lượng',
        body: 'Gom epic, story và bug vào một backlog, sắp theo độ ưu tiên và gắn story point. Nhóm theo epic để thấy từng mảng việc đã xong bao nhiêu phần trăm.',
      },
      {
        title: 'Lập kế hoạch sprint rõ ràng',
        body: 'Đặt mục tiêu sprint, kéo công việc từ backlog vào sprint và chỉ nhận phần việc đội làm nổi. Điểm tổng của sprint hiện ngay khi bạn thêm hoặc bớt việc.',
      },
      {
        title: 'Theo dõi tiến độ trong sprint',
        body: 'Bảng việc cho thấy ai đang làm gì, việc nào bị chặn. Báo cáo và biểu đồ giúp bạn biết sprint có đi đúng hướng hay không trước khi quá muộn.',
      },
      {
        title: 'Retro để lần sau tốt hơn',
        body: 'Ghi lại điều đã ổn, điều chưa ổn và hành động cần làm ngay trong dự án, thay vì để ở một tài liệu rời mà không ai mở lại.',
      },
    ],
    steps: [
      { title: 'Tạo dự án và mời đồng đội', body: 'Đăng ký, tạo workspace và mời thành viên bằng email.' },
      { title: 'Đổ việc vào backlog', body: 'Tạo epic, story và bug, ước lượng và sắp thứ tự.' },
      { title: 'Chạy sprint đầu tiên', body: 'Chọn việc cho sprint, kéo thả trên bảng và theo dõi mỗi ngày.' },
    ],
    faq: [
      {
        question: 'Ktask có hỗ trợ sprint và story point không?',
        answer:
          'Có. Bạn tạo sprint, đặt mục tiêu, ước lượng bằng story point và kéo công việc từ backlog vào sprint.',
      },
      {
        question: 'Đội nhỏ có dùng được không?',
        answer:
          'Được. Gói miễn phí dành cho đội nhỏ bắt đầu, bạn nâng cấp khi cần thêm thành viên hoặc dung lượng.',
      },
      {
        question: 'Giao diện có tiếng Việt không?',
        answer: 'Có. Toàn bộ giao diện có tiếng Việt và tiếng Anh, bạn đổi qua lại bất cứ lúc nào.',
      },
    ],
  },
  {
    slug: 'bang-kanban-quan-ly-cong-viec',
    navLabel: 'Bảng Kanban',
    heading: 'Bảng Kanban quản lý công việc nhóm, kéo thả và theo dõi theo thời gian thực',
    lead: 'Kéo thả công việc giữa các cột trạng thái, nhóm theo epic hoặc người phụ trách, và thấy đồng đội cập nhật ngay lập tức.',
    seoTitle: 'Bảng Kanban quản lý công việc nhóm, kéo thả | Ktask',
    seoDescription:
      'Bảng Kanban của Ktask cho phép kéo thả công việc, nhóm theo epic hoặc người phụ trách, lọc theo độ ưu tiên và cập nhật tức thì cho cả đội. Dùng thử miễn phí.',
    benefits: [
      {
        title: 'Kéo thả giữa các cột trạng thái',
        body: 'Chuyển công việc từ Cần làm sang Đang làm rồi Hoàn thành chỉ bằng một cú kéo. Cột trạng thái do bạn tuỳ chỉnh theo quy trình của đội.',
      },
      {
        title: 'Nhóm theo epic, người, độ ưu tiên',
        body: 'Chia bảng thành các làn theo epic hoặc người phụ trách để biết mỗi người, mỗi mảng việc đang ở đâu mà không phải cuộn qua một danh sách dài.',
      },
      {
        title: 'Cập nhật thời gian thực',
        body: 'Khi đồng đội di chuyển một thẻ, bạn thấy ngay trên màn hình của mình, không cần tải lại trang.',
      },
      {
        title: 'Lọc nhanh những việc cần chú ý',
        body: 'Lọc theo loại công việc, độ ưu tiên hoặc người phụ trách để tập trung vào đúng phần đang cần xử lý.',
      },
    ],
    steps: [
      { title: 'Tạo dự án', body: 'Bảng có sẵn các cột trạng thái cơ bản để bắt đầu ngay.' },
      { title: 'Thêm công việc', body: 'Tạo thẻ, gán người phụ trách và độ ưu tiên.' },
      { title: 'Kéo thả để cập nhật', body: 'Mỗi thay đổi được lưu và hiển thị cho cả đội.' },
    ],
    faq: [
      {
        question: 'Có thể tuỳ chỉnh các cột trạng thái không?',
        answer: 'Có. Bạn đặt tên và sắp xếp lại các trạng thái cho khớp với quy trình của đội.',
      },
      {
        question: 'Bảng Kanban khác backlog thế nào?',
        answer:
          'Backlog là danh sách việc theo thứ tự ưu tiên để lập kế hoạch. Bảng Kanban cho thấy việc đang ở trạng thái nào để theo dõi khi thực hiện.',
      },
    ],
  },
  {
    slug: 'quan-ly-kiem-thu-test-case',
    navLabel: 'Quản lý kiểm thử',
    heading: 'Quản lý test case và bug ngay cạnh công việc phát triển',
    lead: 'Viết test case cạnh story, chạy thử và mở bug từ kết quả thất bại. QA và dev làm việc trên cùng một dữ liệu, không phải đối chiếu giữa nhiều file.',
    seoTitle: 'Phần mềm quản lý test case và bug cho đội QA | Ktask',
    seoDescription:
      'Quản lý test case, chạy kiểm thử và mở bug từ kết quả thất bại ngay trong Ktask, cạnh story và sprint. Dành cho đội QA và dev, giao diện tiếng Việt.',
    benefits: [
      {
        title: 'Test case gắn với story',
        body: 'Mỗi story có test case của nó. Nhìn một story là biết nó đã được kiểm thử chưa và kết quả ra sao.',
      },
      {
        title: 'Chạy thử và ghi kết quả',
        body: 'Ghi lại từng lần chạy với trạng thái đạt hoặc không đạt, để có lịch sử kiểm thử thay vì chỉ có kết quả mới nhất.',
      },
      {
        title: 'Mở bug từ kết quả thất bại',
        body: 'Một test không đạt có thể trở thành bug ngay, giữ nguyên liên kết về test case và story gốc.',
      },
      {
        title: 'Chỉ số chất lượng theo dõi được',
        body: 'Tạo KPI từ kết quả kiểm thử và thấy ngay khi chất lượng lệch khỏi mục tiêu của đội.',
      },
    ],
    steps: [
      { title: 'Viết test case', body: 'Tạo test case cho từng story ngay trong dự án.' },
      { title: 'Chạy và ghi kết quả', body: 'Đánh dấu đạt hoặc không đạt cho mỗi lần chạy.' },
      { title: 'Mở bug và theo dõi', body: 'Bug đi vào backlog và bảng việc như mọi công việc khác.' },
    ],
    faq: [
      {
        question: 'Bug có nằm chung với công việc phát triển không?',
        answer:
          'Có. Bug là một loại công việc trong cùng backlog và bảng việc, nên bạn xếp ưu tiên và đưa vào sprint như mọi việc khác.',
      },
      {
        question: 'Dev và QA có cần công cụ riêng không?',
        answer: 'Không. Cả hai làm việc trong cùng một workspace và thấy cùng một dữ liệu.',
      },
    ],
  },
]

export function findSolution(slug: string): Solution | undefined {
  return SOLUTIONS.find((solution) => solution.slug === slug)
}
