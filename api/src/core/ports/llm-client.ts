export const LLM_CLIENT = Symbol('LlmClient');

export interface LlmGenerateOptions {
  readonly systemPrompt: string;
  readonly userPrompt: string;
  readonly maxTokens?: number;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
}

export interface LlmTextResult {
  readonly text: string;
  readonly model: string;
  readonly promptTokens: number;
  readonly completionTokens: number;
}

export interface LlmClient {
  generateText(options: LlmGenerateOptions): Promise<LlmTextResult>;
  generateJson<T>(
    options: LlmGenerateOptions & {
      readonly fallback: () => T;
      readonly parse: (raw: unknown) => T;
    },
  ): Promise<{ data: T; model: string; promptTokens: number; completionTokens: number }>;
}
