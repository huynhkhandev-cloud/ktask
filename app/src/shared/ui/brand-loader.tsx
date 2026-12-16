/** Same markup and styles as the splash in index.html, so loading never flickers. */
export function BrandLoader({ label = 'Ktask', note }: { label?: string; note?: string }) {
  return (
    <div className="brand-loader" role="status" aria-label={label}>
      <div className="brand-loader__mark">
        <img src="/favicon.svg" alt="" />
      </div>
      {note ? <p className="brand-loader__note">{note}</p> : null}
    </div>
  )
}
