export const MCP_CLIENTS = ['claude', 'codex', 'vscode', 'cursor'] as const
export type McpClient = (typeof MCP_CLIENTS)[number]

export const MCP_CLIENT_NAMES: Record<McpClient, string> = {
  claude: 'Claude Code',
  codex: 'Codex',
  vscode: 'VS Code',
  cursor: 'Cursor',
}

/**
 * What to run or paste to connect each client. Without a token the client signs in
 * through the browser (OAuth). Tokens are server-made base64url, safe to quote.
 */
export function installCommand(client: McpClient, url: string, token: string | null): string {
  const headers = token === null ? undefined : { Authorization: `Bearer ${token}` }
  switch (client) {
    case 'claude': {
      const add = `claude mcp add --transport http ktask ${url}`
      return token === null ? add : `${add} \\\n  --header "Authorization: Bearer ${token}"`
    }
    case 'codex': {
      const add = `codex mcp add ktask --url ${url}`
      return token === null
        ? `${add}\ncodex mcp login ktask`
        : `export KTASK_MCP_TOKEN="${token}"\n${add} --bearer-token-env-var KTASK_MCP_TOKEN`
    }
    case 'vscode':
      return `code --add-mcp '${JSON.stringify({ name: 'ktask', type: 'http', url, headers })}'`
    case 'cursor':
      return JSON.stringify({ mcpServers: { ktask: { url, headers } } }, null, 2)
  }
}
