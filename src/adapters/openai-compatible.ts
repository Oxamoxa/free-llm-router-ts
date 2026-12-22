import { ProviderError } from '../errors.js';
import type { Adapter, ProviderName } from '../types.js';
import { requestJson } from './http.js';

// Mistral, Groq and OpenRouter use the OpenAI chat completions format.
export interface OpenAICompatibleConfig {
  name: ProviderName;
  apiKeyEnv: string;
  url: string;
  defaultModel: string;
}

export function createOpenAICompatibleAdapter(cfg: OpenAICompatibleConfig): Adapter {
  return {
    name: cfg.name,
    defaultModel: cfg.defaultModel,

    // Read the key at call time, so tests and env changes work.
    isEnabled: () => Boolean(process.env[cfg.apiKeyEnv]),

    async complete(messages, options) {
      const apiKey = process.env[cfg.apiKeyEnv];
      if (!apiKey) {
        throw new ProviderError(`${cfg.name}: ${cfg.apiKeyEnv} is not set`, cfg.name);
      }
      const model = options.model ?? cfg.defaultModel;

      const body: Record<string, unknown> = {
        model,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
      };
      if (options.temperature !== undefined) body.temperature = options.temperature;
      if (options.maxTokens !== undefined) body.max_tokens = options.maxTokens;

      const data = await requestJson(
        cfg.name,
        cfg.url,
        { authorization: `Bearer ${apiKey}` },
        body,
        options.signal,
      );

      const text = data?.choices?.[0]?.message?.content;
      if (typeof text !== 'string') {
        throw new ProviderError(
          `${cfg.name}: unexpected response (no choices[0].message.content)`,
          cfg.name,
        );
      }
      return {
        text,
        provider: cfg.name,
        model: typeof data.model === 'string' ? data.model : model,
      };
    },
  };
}
