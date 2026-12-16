import { jest } from '@jest/globals';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../../../../core/config/env';
import { OpenAiCompatibleLlmAdapter } from './openai-compatible-llm.adapter';

function makeConfig(overrides: Partial<Record<keyof Env, unknown>> = {}) {
  const map: Record<string, unknown> = {
    LLM_API_KEY: undefined,
    LLM_BASE_URL: 'https://llm.example.test/v1/',
    LLM_MODEL: 'gpt-4o-mini',
    ...overrides,
  };
  return {
    get: (key: string) => map[key],
  } as unknown as ConfigService<Env, true>;
}

describe('OpenAiCompatibleLlmAdapter', () => {
  const origFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = origFetch;
  });

  it('uses local heuristic fallback when LLM_API_KEY is unset', async () => {
    const adapter = new OpenAiCompatibleLlmAdapter(makeConfig());
    const textRes = await adapter.generateText({
      systemPrompt: 'Summarize',
      userPrompt: '<b>Fix checkout bug</b>   soon',
    });
    expect(textRes.model).toBe('local-heuristic');
    expect(textRes.text).toContain('Fix checkout bug soon');

    const jsonRes = await adapter.generateJson({
      systemPrompt: 'Return json',
      userPrompt: 'draft',
      fallback: () => ({ title: 'Fallback' }),
      parse: (raw) => raw as { title: string },
    });
    expect(jsonRes.data).toEqual({ title: 'Fallback' });
    expect(jsonRes.model).toBe('local-heuristic');
  });

  it('calls OpenAI-compatible chat completions endpoint and strips fenced JSON', async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        model: 'gpt-4o-mini-2026',
        choices: [{ message: { content: '```json\n{"ok":true,"count":3}\n```' } }],
        usage: { prompt_tokens: 15, completion_tokens: 9 },
      }),
    })) as unknown as typeof fetch;

    const adapter = new OpenAiCompatibleLlmAdapter(
      makeConfig({ LLM_API_KEY: 'sk-test-key' }),
    );
    const result = await adapter.generateJson({
      systemPrompt: 'JSON please',
      userPrompt: 'count items',
      fallback: () => ({ ok: false, count: 0 }),
      parse: (raw) => raw as { ok: boolean; count: number },
    });

    expect(result).toEqual({
      data: { ok: true, count: 3 },
      model: 'gpt-4o-mini-2026',
      promptTokens: 15,
      completionTokens: 9,
    });
  });

  it('falls back gracefully when LLM returns invalid JSON and throws on HTTP error', async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: 'not json at all' } }],
      }),
    })) as unknown as typeof fetch;

    const adapter = new OpenAiCompatibleLlmAdapter(
      makeConfig({ LLM_API_KEY: 'sk-test-key' }),
    );
    const badJson = await adapter.generateJson({
      systemPrompt: 'JSON',
      userPrompt: 'test',
      fallback: () => ({ safe: true }),
      parse: (raw) => raw as { safe: boolean },
    });
    expect(badJson.data).toEqual({ safe: true });

    globalThis.fetch = jest.fn(async () => ({
      ok: false,
      status: 503,
      json: async () => ({}),
    })) as unknown as typeof fetch;

    await expect(
      adapter.generateText({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        timeoutMs: 1000,
      }),
    ).rejects.toThrow(/HTTP 503/);
  });
});
