import { type LucideIcon, ListPlus, Search, Send, ShieldAlert, Sparkles, Square, X } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../../shared/ui/display'
import { AgentFeedback } from './agent-feedback'
import { AgentProposals } from './agent-proposals'
import { useAgentRun } from './use-agent-run'

type ChatKind = 'work-item-draft' | 'delivery-risk' | 'query-builder'

export interface ChatAction {
  kind: ChatKind
  label: string
}

/** These answer to what the user types; the others run on their own. */
const NEEDS_TEXT: ReadonlySet<ChatKind> = new Set<ChatKind>(['work-item-draft', 'query-builder'])
const ICONS: Record<ChatKind, LucideIcon> = {
  'work-item-draft': ListPlus,
  'delivery-risk': ShieldAlert,
  'query-builder': Search,
}

interface Turn {
  id: number
  kind: ChatKind
  prompt: string
  text: string
}

/** A floating assistant: each message runs one agent and answers in place. */
export function AiChat({
  projectId,
  actions,
  placeholder,
  onAccepted,
}: {
  projectId: string
  /** The first action that takes text is the one typed messages go to. */
  actions: readonly ChatAction[]
  placeholder: string
  onAccepted?: () => void
}) {
  const { t } = useTranslation('ai')
  const [open, setOpen] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])

  const typedKind = actions.find((action) => NEEDS_TEXT.has(action.kind))!.kind

  const ask = (kind: ChatKind, text: string, asked = '') =>
    setTurns((list) => [...list, { id: list.length, kind, text, prompt: asked }])

  const send = (event: FormEvent) => {
    event.preventDefault()
    const text = prompt.trim()
    if (!text) return
    ask(typedKind, text, text)
    setPrompt('')
  }

  return (
    <>
      <section
        hidden={!open}
        aria-label={t('chat.title')}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        className="fixed right-4 bottom-24 z-40 flex h-[min(34rem,calc(100dvh-8rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[24px] border border-line bg-white text-text shadow-[0_32px_64px_-24px_rgb(0_0_0/0.45)] [&[hidden]]:hidden dark:bg-[#1b2230]"
      >
        <header className="flex items-center gap-3 border-b border-line p-3">
          <span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-[#ff4b0b] to-[#7c3aed] text-white">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div className="grid justify-items-start gap-0.5">
            <h2 className="text-sm font-extrabold">{t('chat.title')}</h2>
            <Badge tone="neutral">{t('agent.proposeOnly')}</Badge>
          </div>
          <button
            type="button"
            aria-label={t('chat.close')}
            onClick={() => setOpen(false)}
            className="ml-auto grid size-8 place-items-center rounded-full hover:bg-surface-muted"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        <div role="log" className="grid flex-1 content-start gap-3 overflow-y-auto p-3">
          <p className="mr-8 rounded-2xl rounded-tl-md bg-surface-muted px-3.5 py-2.5 text-sm">{t(typedKind === 'query-builder' ? 'chat.queryGreeting' : 'chat.greeting')}</p>
          {turns.map((turn) => (
            <ChatTurn key={turn.id} turn={turn} projectId={projectId} onAccepted={onAccepted} />
          ))}
        </div>

        <div className="grid gap-2 border-t border-line p-3">
          <div className="flex flex-wrap gap-2">
            {actions.map((action) => (
              <Chip
                key={action.kind}
                icon={ICONS[action.kind]}
                label={action.label}
                onClick={() => (NEEDS_TEXT.has(action.kind) ? input.current?.focus() : ask(action.kind, action.label))}
              />
            ))}
          </div>
          <form onSubmit={send} className="flex items-center gap-2">
            <input
              ref={input}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={placeholder}
              aria-label={placeholder}
              className="h-11 min-w-0 flex-1 rounded-full border border-line bg-transparent px-4 text-sm outline-none focus:border-accent"
            />
            <button
              type="submit"
              aria-label={t('chat.send')}
              disabled={!prompt.trim()}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-[#d63a00] text-white disabled:opacity-40"
            >
              <Send className="size-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </section>

      <button
        type="button"
        aria-label={open ? t('chat.close') : t('chat.open')}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="fixed right-4 bottom-4 z-40 grid size-14 place-items-center rounded-full bg-gradient-to-br from-[#ff4b0b] to-[#7c3aed] text-white shadow-[0_18px_36px_-12px_rgb(124_58_237/0.7)] transition-transform hover:scale-105"
      >
        {open ? <X className="size-6" aria-hidden="true" /> : <Sparkles className="size-6" aria-hidden="true" />}
      </button>
    </>
  )
}

function Chip({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-bold hover:border-accent"
    >
      <Icon className="size-3.5 text-accent" aria-hidden="true" />
      {label}
    </button>
  )
}

function ChatTurn({ turn, projectId, onAccepted }: { turn: Turn; projectId: string; onAccepted?: () => void }) {
  const { t } = useTranslation('ai')
  const { running, logs, snapshot, errorState, runId, run, cancel } = useAgentRun({ projectId, kind: turn.kind })
  const started = useRef(false)
  const end = useRef<HTMLDivElement>(null)

  // Once per message, also under StrictMode's double effects.
  useEffect(() => {
    if (started.current) return
    started.current = true
    void run(turn.prompt)
  }, [run, turn.prompt])

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'nearest' })
  }, [logs, snapshot, errorState])

  return (
    <>
      <p className="ml-8 justify-self-end rounded-2xl rounded-tr-md bg-[#d63a00] px-3.5 py-2.5 text-sm break-words text-white">
        {turn.text}
      </p>
      <div className="grid min-w-0 gap-2 rounded-2xl rounded-tl-md bg-surface-muted p-3">
        <AgentFeedback running={running} logs={logs} errorState={errorState} />
        <AgentProposals key={runId} snapshot={snapshot} projectId={projectId} onAccepted={onAccepted} />
        {running && (
          <button type="button" onClick={cancel} className="flex items-center gap-1.5 justify-self-start text-xs font-bold text-accent">
            <Square className="size-3" aria-hidden="true" />
            {t('agent.actions.cancel')}
          </button>
        )}
        <div ref={end} />
      </div>
    </>
  )
}
