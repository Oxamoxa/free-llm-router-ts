import { ConfigError, ProviderError, RouterError, type Failure } from './errors.js';
import type { Adapter, ChatOptions, ChatResponse, Message } from './types.js';
import { adapterByName, DEFAULT_ORDER } from './adapters/index.js';

const HINT =
  'Set one of GEMINI_API_KEY, MISTRAL_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, or OLLAMA_HOST.';

const ROLES = ['system', 'user', 'assistant'];

// Pick the adapters to try, in order, from the environment.
function selectAdapters(options: ChatOptions): Adapter[] {
  if (options.provider) {
    const adapter = adapterByName[options.provider];
    if (!adapter) throw new ConfigError(`Unknown provider "${options.provider}".`);
    if (!adapter.isEnabled()) {
      throw new ConfigError(`Provider "${options.provider}" is not enabled. ${HINT}`);
    }
    return [adapter];
  }
  const order = options.order ?? DEFAULT_ORDER;
  for (const name of order) {
    if (!adapterByName[name]) throw new ConfigError(`Unknown provider "${name}" in "order".`);
  }
  return order.map((name) => adapterByName[name]).filter((a) => a.isEnabled());
}

/**
 * Send a chat request. Try the first enabled provider.
 * If it fails (error, rate limit, network), try the next one.
 */
export async function chat(messages: Message[], options: ChatOptions = {}): Promise<ChatResponse> {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new ConfigError('messages must be a non-empty array.');
  }
  for (const m of messages) {
    if (!m || !ROLES.includes(m.role) || typeof m.content !== 'string') {
      throw new ConfigError('Each message needs a role ("system", "user" or "assistant") and a text content.');
    }
  }

  // Model names differ between providers, so a custom model needs one provider.
  if (options.model !== undefined && !options.provider) {
    throw new ConfigError('The "model" option needs "provider". Model names differ between providers.');
  }

  const adapters = selectAdapters(options);
  if (adapters.length === 0) throw new ConfigError(`No provider is enabled. ${HINT}`);

  const failures: Failure[] = [];
  for (const adapter of adapters) {
    try {
      return await adapter.complete(messages, options);
    } catch (err) {
      // A cancelled request stops here. Do not try the next provider.
      if (options.signal?.aborted) throw err;
      // Keep a readable message and continue with the next provider.
      const error =
        err instanceof ProviderError
          ? err
          : new ProviderError(err instanceof Error ? err.message : String(err), adapter.name);
      failures.push({ provider: adapter.name, message: error.message });
    }
  }
  throw new RouterError(failures);
}
