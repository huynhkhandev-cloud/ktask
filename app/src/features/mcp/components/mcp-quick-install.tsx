import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { installCommand, MCP_CLIENT_NAMES, MCP_CLIENTS, type McpClient } from './mcp-install-commands'

const HINTS = {
  token: { claude: 'hintClaude', codex: 'hintCodex', vscode: 'hintVscode', cursor: 'hintCursor' },
  login: { claude: 'loginHintClaude', codex: 'loginHintCodex', vscode: 'loginHintVscode', cursor: 'loginHintCursor' },
} as const

/** A little terminal window with one ready-to-copy setup command per client. */
export function McpQuickInstall({ url, token }: { url: string; token: string | null }) {
  const { t } = useTranslation('mcp')
  const [client, setClient] = useState<McpClient>('claude')
  const [copied, setCopied] = useState<string | null>(null)
  const [chosenMode, setMode] = useState<'login' | 'token' | null>(null)
  // A freshly made token is shown only once, so switch to it unless the user picked a mode.
  const mode = chosenMode ?? (token ? 'token' : 'login')
  const command = installCommand(client, url, mode === 'login' ? null : (token ?? 'ktk_mcp_YOUR_TOKEN_HERE'))

  return (
    <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-hidden rounded-2xl border border-white/10 bg-[#1c1c22] text-[#e6e6ea]">
      <div className="flex flex-wrap items-center gap-3 border-b border-white/10 px-4 py-2.5">
        <span aria-hidden="true" className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
        </span>
        <h2 className="flex-1 text-xs font-bold">{t('tokens.snippet.title')}</h2>
        <div className="flex flex-wrap gap-0.5 rounded-full bg-white/5 p-0.5">
          {MCP_CLIENTS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={client === id}
              onClick={() => setClient(id)}
              className={`rounded-full px-3 py-1 text-xs font-bold ${client === id ? 'bg-[#d63a00] text-white' : 'text-white/60 hover:text-white'}`}
            >
              {MCP_CLIENT_NAMES[id]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-4 border-b border-white/10 px-4">
        {(['login', 'token'] as const).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => setMode(id)}
            className={`-mb-px border-b-2 py-2 text-xs font-bold ${mode === id ? 'border-[#ff7a2e] text-white' : 'border-transparent text-white/50 hover:text-white'}`}
          >
            {t(id === 'login' ? 'tokens.snippet.modeLogin' : 'tokens.snippet.modeToken')}
          </button>
        ))}
      </div>
      <pre className="overflow-x-auto p-4 text-xs leading-relaxed">{command}</pre>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-2.5">
        <p className="min-w-0 flex-1 text-[11px] text-white/60">
          {t(`tokens.snippet.${HINTS[mode][client]}`)}{' '}
          {mode === 'token' && t(token ? 'tokens.snippet.ready' : 'tokens.snippet.placeholder')}
        </p>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20"
          onClick={() => {
            void navigator.clipboard?.writeText(command)
            setCopied(command)
          }}
        >
          {copied === command ? <Check className="size-3" aria-hidden="true" /> : <Copy className="size-3" aria-hidden="true" />}
          {t(copied === command ? 'tokens.snippet.copied' : 'tokens.snippet.copyCommand')}
        </button>
      </div>
    </section>
  )
}
