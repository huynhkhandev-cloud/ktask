import '../../../shared/ui/glass/glass.css'
import './landing.css'
import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { useSession } from '../../auth'
import { Agents } from './agents'
import { Closing } from './closing'
import { Dock } from '../../../shared/ui/glass/dock'
import { Features } from './features'
import { Ecosystem } from './ecosystem'
import { Hero } from './hero'
import { Intro } from './intro'
import { Manifesto } from './manifesto'
import { MenuBar } from '../../../shared/ui/glass/menu-bar'
import { Wallpaper } from '../../../shared/ui/glass/wallpaper'
import { Workflow } from './workflow'

export function LandingView() {
  const { isAuthenticated } = useSession()
  const { hash } = useLocation()

  useEffect(() => {
    document.getElementById(hash.slice(1))?.scrollIntoView?.()
  }, [hash])

  return (
    <div id="top" className="landing glass-scope relative min-h-dvh">
      <Intro />
      <Wallpaper />
      <MenuBar signedIn={isAuthenticated} />
      <main>
        <Hero signedIn={isAuthenticated} />
        <Manifesto />
        <Workflow />
        <Features />
        <Agents />
        <Ecosystem />
        <Closing signedIn={isAuthenticated} />
      </main>
      <Dock signedIn={isAuthenticated} />
    </div>
  )
}
