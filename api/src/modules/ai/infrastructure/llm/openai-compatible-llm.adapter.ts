import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../../core/config/env';
import type {
  LlmClient,
  LlmGenerateOptions,
  LlmTextResult,
} from '../../../../core/ports/llm-client';

@Injectable()
export class OpenAiCompatibleLlmAdapter implements LlmClient {
  private readonly apiKey: string | undefined;
  private readonly baseUrl: string;
  private readonly model: string;

  constructor(config: ConfigService<Env, true>) {
    this.apiKey = config.get('LLM_API_KEY', { infer: true });
    this.baseUrl = config
      .get('LLM_BASE_URL', { infer: true })
      .replace(/\/$/, '');
    this.model = config.get('LLM_MODEL', { infer: true });
  }

  async generateText(options: LlmGenerateOptions): Promise<LlmTextResult> {
    if (!this.apiKey) {
      // Deterministic local heuristic fallback when no external LLM key is configured
      const stripped = options.userPrompt
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 600);
      return {
        text: `Summary & Suggestion:\n${stripped}`,
        model: 'local-heuristic',
        promptTokens: Math.ceil(options.userPrompt.length / 4),
        completionTokens: Math.ceil(stripped.length / 4),
      };
    }

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? 20_000,
    );
    const onExternalAbort = () => controller.abort();
    options.signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const res = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: options.maxTokens ?? 1000,
          temperature: 0.2,
          messages: [
            { role: 'system', content: options.systemPrompt },
            { role: 'user', content: options.userPrompt },
          ],
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`LLM provider returned HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        model?: string;
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const text = data.choices?.[0]?.message?.content?.trim() ?? '';
      return {
        text,
        model: data.model ?? this.model,
        promptTokens: data.usage?.prompt_tokens ?? 0,
        completionTokens: data.usage?.completion_tokens ?? 0,
      };
    } finally {
      clearTimeout(timeout);
      options.signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  async generateJson<T>(
    options: LlmGenerateOptions & {
      readonly fallback: () => T;
      readonly parse: (raw: unknown) => T;
    },
  ): Promise<{
    data: T;
    model: string;
    promptTokens: number;
    completionTokens: number;
  }> {
    if (!this.apiKey) {
      return {
        data: options.fallback(),
        model: 'local-heuristic',
        promptTokens: Math.ceil(options.userPrompt.length / 4),
        completionTokens: 120,
      };
    }

    const res = await this.generateText({
      ...options,
      systemPrompt: `${options.systemPrompt} Respond with valid JSON only, no markdown fences.`,
    });
    try {
      const cleaned = res.text
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned) as unknown;
      return {
        data: options.parse(parsed),
        model: res.model,
        promptTokens: res.promptTokens,
        completionTokens: res.completionTokens,
      };
    } catch {
      return {
        data: options.fallback(),
        model: res.model,
        promptTokens: res.promptTokens,
        completionTokens: res.completionTokens,
      };
    }
  }
}
