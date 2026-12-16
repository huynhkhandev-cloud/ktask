export const KWORKS_URL = 'https://www.kwork.io.vn/'

export function KworksMark({ className = '' }: { className?: string }) {
  return <img src={`${KWORKS_URL}kwork-mark.svg`} alt="" className={className} />
}
