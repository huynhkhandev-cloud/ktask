import { useTranslation } from 'react-i18next'
import { KWORKS_URL, KworksMark } from '../../../shared/ui/glass/kworks'

/** The pill above the headline that says whose family Ktask belongs to. */
export function KworksBadge() {
  const { t } = useTranslation('landing')
  return (
    <a href={KWORKS_URL} target="_blank" rel="noreferrer" className="kworks-badge mb-5 inline-flex rounded-full p-[1.5px]">
      <span className="lg lg-strong inline-flex items-center gap-2 rounded-full py-1.5 pr-4 pl-2 text-xs font-bold md:text-sm">
        <KworksMark className="size-6 rounded-full" />
        {t('ecosystem.badge')}
      </span>
    </a>
  )
}
