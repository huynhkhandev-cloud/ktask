import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'

const BLOBS = [
  { color: '#ff6a1a', box: 'top-[-12vh] right-[-8vw] h-[70vh] w-[62vw] rotate-[-18deg]', travel: 260 },
  { color: '#ffb547', box: 'top-[34vh] left-[-14vw] h-[56vh] w-[52vw] rotate-[24deg]', travel: -190 },
  { color: '#2f7cf6', box: 'bottom-[-18vh] right-[6vw] h-[62vh] w-[56vw] rotate-[12deg]', travel: -300 },
  { color: '#14b8a6', box: 'top-[8vh] left-[18vw] h-[40vh] w-[34vw] rotate-[-32deg]', travel: 140 },
]

/** The colour behind the glass; it drifts as the page scrolls. */
export function Wallpaper() {
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll()

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      {BLOBS.map((blob) => (
        <Blob key={blob.color} {...blob} progress={scrollYProgress} still={Boolean(reduce)} />
      ))}
    </div>
  )
}

function Blob({
  color,
  box,
  travel,
  progress,
  still,
}: (typeof BLOBS)[number] & {
  progress: ReturnType<typeof useScroll>['scrollYProgress']
  still: boolean
}) {
  const y = useTransform(progress, [0, 1], [0, still ? 0 : travel])

  return (
    <motion.div
      data-blob
      style={{
        y,
        opacity: 'var(--wall-opacity)',
        background: `radial-gradient(closest-side, ${color}, ${color}99 45%, transparent 100%)`,
      }}
      className={`absolute rounded-[50%] ${box}`}
    />
  )
}
