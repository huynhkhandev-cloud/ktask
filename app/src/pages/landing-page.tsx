import { LandingView } from '../features/landing'
import { HOME_META } from '../seo/home-meta'
import { Seo } from '../seo/seo'

export function LandingPage() {
  return (
    <>
      <Seo page={HOME_META} />
      <LandingView />
    </>
  )
}
