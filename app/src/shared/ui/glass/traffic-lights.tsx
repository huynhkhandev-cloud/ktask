/** The three window buttons of a macOS window, for decoration only. */
export function TrafficLights() {
  return (
    <div aria-hidden="true" className="flex gap-1.5">
      <span className="size-3 rounded-full bg-[#ff5f57]" />
      <span className="size-3 rounded-full bg-[#febc2e]" />
      <span className="size-3 rounded-full bg-[#28c840]" />
    </div>
  )
}
