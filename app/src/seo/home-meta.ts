import { organizationLd, softwareApplicationLd, websiteLd } from './json-ld'
import type { PageMeta } from './page-meta'

const HOME_DESCRIPTION =
  'Ktask gom backlog, bảng Kanban, kiểm thử và wiki vào một workspace, bằng tiếng Việt. Lên kế hoạch sprint, theo dõi tiến độ và giao đúng hạn. Dùng thử miễn phí.'

/** The landing page ships in the main bundle, so its meta lives apart from the content pages. */
export const HOME_META: PageMeta = {
  path: '/',
  title: 'Ktask: quản lý dự án Scrum và Kanban cho đội phần mềm',
  description: HOME_DESCRIPTION,
  jsonLd: [organizationLd(), websiteLd(), softwareApplicationLd(HOME_DESCRIPTION)],
  changefreq: 'weekly',
  priority: 1,
}
