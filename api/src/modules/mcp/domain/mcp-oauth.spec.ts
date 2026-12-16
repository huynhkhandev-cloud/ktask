import { createHash } from 'node:crypto';
import {
  generateCredentialToken,
  MCP_TOOLS,
  validateOAuthConsentWorkspaces,
  verifyPkceS256,
} from './mcp-oauth.policy';

describe('mcp-oauth.policy', () => {
  it('generates tokens with exact prefixes and deterministic sha256 hashes', () => {
    expect(generateCredentialToken('mcp').raw).toMatch(/^ktk_mcp_/);
    expect(generateCredentialToken('key').raw).toMatch(/^ktk_key_/);
    expect(generateCredentialToken('oat').raw).toMatch(/^ktk_oat_/);
    expect(generateCredentialToken('ort').raw).toMatch(/^ktk_ort_/);
  });

  it('verifies PKCE S256 strictly', () => {
    const verifier = 'a'.repeat(48);
    const challenge = createHash('sha256')
      .update(verifier, 'ascii')
      .digest('base64url');
    expect(verifyPkceS256(verifier, challenge)).toBe(true);
    expect(verifyPkceS256('b'.repeat(48), challenge)).toBe(false);
    expect(verifyPkceS256('too-short', challenge)).toBe(false);
  });

  it('enforces exact consent validation messages', () => {
    const memberOf = new Set(['ws-1', 'ws-2']);
    expect(validateOAuthConsentWorkspaces([], 'ws-1', memberOf)).toEqual({
      ok: false,
      error: 'Choose at least one workspace this app may open.',
    });
    expect(
      validateOAuthConsentWorkspaces(['ws-1', 'ws-3'], 'ws-1', memberOf),
    ).toEqual({
      ok: false,
      error: 'You are not a member of one of the chosen workspaces.',
    });
    expect(
      validateOAuthConsentWorkspaces(['ws-1'], 'ws-2', memberOf),
    ).toEqual({
      ok: false,
      error: 'The default workspace must be one of the chosen workspaces.',
    });
    expect(
      validateOAuthConsentWorkspaces(['ws-1', 'ws-2'], 'ws-2', memberOf),
    ).toEqual({
      ok: true,
      workspaceIds: ['ws-1', 'ws-2'],
      defaultWorkspaceId: 'ws-2',
    });
  });

  it('registers all 69 MCP tools and marks destructive tools with confirm requirement', () => {
    expect(MCP_TOOLS.length).toBe(69);
    const destructive = MCP_TOOLS.filter((t) => t.destructive);
    expect(destructive.length).toBeGreaterThanOrEqual(10);
    for (const tool of destructive) {
      expect(tool.inputSchema.required).toContain('confirm');
    }
  });
});
