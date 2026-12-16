import '../../../shared/ui/glass/glass.css'
import './auth.css'
import { useMotionValue, useSpring } from 'motion/react'
import { type PointerEvent, type ReactNode, useRef } from 'react'
import { Dock } from '../../../shared/ui/glass/dock'
import { Glass } from '../../../shared/ui/glass/glass'
import { MenuBar } from '../../../shared/ui/glass/menu-bar'
import { Wallpaper } from '../../../shared/ui/glass/wallpaper'
import { useSession } from '../api/use-session'
import { AuthStage } from './auth-stage'
import { AuthTabs } from './auth-tabs'
import { DeskClock } from './desk-clock'
import { Floating, NoteCard, SprintRing } from './desk-widgets'

/** The sign-in screens are a macOS-like lock screen: one view, never scrolling. */
export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  const { isAuthenticated } = useSession()
  const desk = useRef<HTMLDivElement>(null)
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const pointer = {
    x: useSpring(rawX, { stiffness: 60, damping: 20 }),
    y: useSpring(rawY, { stiffness: 60, damping: 20 }),
  }

  const follow = (event: PointerEvent) => {
    rawX.set(event.clientX / window.innerWidth - 0.5)
    rawY.set(event.clientY / window.innerHeight - 0.5)
  }

  return (
    <div ref={desk} onPointerMove={follow} className="glass-scope desk relative flex h-dvh flex-col overflow-hidden">
      <Wallpaper />

      <MenuBar signedIn={isAuthenticated} />

      <main className="relative flex min-h-0 flex-1 items-center justify-center px-4 pt-[76px] pb-3 md:pb-[84px]">
        {/* Decoration around the form; wide screens only. */}
        <div className="desk-widget pointer-events-none absolute top-[6%] left-[4%] hidden lg:block">
          <DeskClock />
        </div>
        <Floating pointer={pointer} bounds={desk} depth={-46} tilt={-6} className="bottom-[8%] left-[7%]">
          <SprintRing />
        </Floating>
        <Floating pointer={pointer} bounds={desk} depth={38} tilt={5} className="top-[10%] right-[5%]">
          <NoteCard id="review" />
        </Floating>
        <Floating pointer={pointer} bounds={desk} depth={70} tilt={-4} className="top-[42%] right-[2%]">
          <NoteCard id="bug" />
        </Floating>
        <Floating pointer={pointer} bounds={desk} depth={-30} tilt={6} className="right-[8%] bottom-[10%]">
          <NoteCard id="test" />
        </Floating>

        <Glass className="auth-panel lg-strong relative z-10 flex max-h-full w-full max-w-[420px] flex-col rounded-[36px]">
          <div className="auth-scroll min-h-0 overflow-y-auto rounded-[36px]">
            <AuthTabs />
            <AuthStage>
              <div className="auth-heading mt-6 flex items-center gap-4">
                <div className="auth-avatar relative grid size-14 shrink-0 place-items-center">
                  <img src="/favicon.svg" alt="" width={40} height={40} className="rounded-full" />
                </div>
                <div>
                  <h1 className="text-2xl leading-tight font-extrabold tracking-tight">{title}</h1>
                  <p className="auth-subtitle mt-0.5 text-xs text-text-muted">{subtitle}</p>
                </div>
              </div>
              <div className="auth-form mt-6">{children}</div>
            </AuthStage>
          </div>
        </Glass>
      </main>

      <Dock signedIn={isAuthenticated} pinned />
    </div>
  )
}
