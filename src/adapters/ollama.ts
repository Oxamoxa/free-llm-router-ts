import { ProviderError } from '../errors.js';
import type { Adapter } from '../types.js';
import { requestJson } from './http.js';

const DEFAULT_MODEL = 'llama3.2';

// Ollama runs on your own machine. It is enabled when OLLAMA_HOST is set.
export const ollamaAdapter: Adapter = {
  name: 'ollama',
  defaultModel: DEFAULT_MODEL,
  isEnabled: () => Boolean(process.env.OLLAMA_HOST),

  async complete(messages, options) {
    const host = process.env.OLLAMA_HOST;
    if (!host) {
      throw new ProviderError('ollama: OLLAMA_HOST is not set', 'ollama');
    }
    const model = options.model ?? process.env.OLLAMA_MODEL ?? DEFAULT_MODEL;

    const body: Record<string, unknown> = {
      model,
      stream: false,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    };
    const modelOptions: Record<string, unknown> = {};
    if (options.temperature !== undefined) modelOptions.temperature = options.temperature;
    if (options.maxTokens !== undefined) modelOptions.num_predict = options.maxTokens;
    if (Object.keys(modelOptions).length > 0) body.options = modelOptions;

    const data = await requestJson(
      'ollama',
      `${host.replace(/\/+$/, '')}/api/chat`,
      {},
      body,
      options.signal,
    );

    const text = data?.message?.content;
    if (typeof text !== 'string') {
      throw new ProviderError('ollama: unexpected response (no message.content)', 'ollama');
    }
    return { text, provider: 'ollama', model: typeof data.model === 'string' ? data.model : model };
  },
};
