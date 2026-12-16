import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

const COMPONENTS: Components = {
  h2: ({ children }) => (
    <h2 className="mt-12 mb-4 text-2xl font-extrabold tracking-tight text-balance">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-8 mb-3 text-xl font-bold tracking-tight">{children}</h3>
  ),
  p: ({ children }) => <p className="my-5 text-base leading-8 text-text">{children}</p>,
  ul: ({ children }) => <ul className="my-5 list-disc space-y-2 pl-6 leading-8">{children}</ul>,
  ol: ({ children }) => <ol className="my-5 list-decimal space-y-2 pl-6 leading-8">{children}</ol>,
  a: ({ href, children }) => (
    <a href={href} className="font-medium text-accent-strong underline underline-offset-4">
      {children}
    </a>
  ),
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  blockquote: ({ children }) => (
    <blockquote className="my-6 border-l-4 border-accent pl-5 text-text-muted italic">
      {children}
    </blockquote>
  ),
  table: ({ children }) => (
    <div className="my-6 overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-line bg-surface-muted px-4 py-2.5 font-semibold">{children}</th>
  ),
  td: ({ children }) => <td className="border-b border-line px-4 py-2.5">{children}</td>,
  code: ({ children }) => (
    <code className="rounded bg-surface-muted px-1.5 py-0.5 text-[0.9em]">{children}</code>
  ),
}

/** Renders trusted, repository-owned Markdown. Never pass user input through it. */
export function Prose({ children }: { children: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>{children}</ReactMarkdown>
}
