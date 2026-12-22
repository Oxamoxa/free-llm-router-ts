// Shared types for every provider. All adapters use these types.

export type Role = 'system' | 'user' | 'assistant';

export interface Message {
  role: Role;
  content: string;
}

export type ProviderName = 'gemini' | 'mistral' | 'groq' | 'openrouter' | 'ollama';

export interface ChatOptions {
  /** Force one provider. No fallback is done in this case. */
  provider?: ProviderName;
  /** Custom fallback order. Default: gemini, mistral, groq, openrouter, ollama. */
  order?: ProviderName[];
  /**
   * Override the model. Needs `provider`, because model names differ between
   * providers. Without `model`, each provider uses its default model.
   */
  model?: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface ChatResponse {
  text: string;
  provider: ProviderName;
  model: string;
}

/** An adapter knows how to talk to one provider. */
export interface Adapter {
  name: ProviderName;
  defaultModel: string;
  /** True when the provider can be used (API key or host is set). */
  isEnabled(): boolean;
  complete(messages: Message[], options: ChatOptions): Promise<ChatResponse>;
}
