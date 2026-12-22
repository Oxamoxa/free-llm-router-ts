import { createOpenAICompatibleAdapter } from './openai-compatible.js';

// "openrouter/free" lets OpenRouter pick a free model that is available now.
export const openrouterAdapter = createOpenAICompatibleAdapter({
  name: 'openrouter',
  apiKeyEnv: 'OPENROUTER_API_KEY',
  url: 'https://openrouter.ai/api/v1/chat/completions',
  defaultModel: 'openrouter/free',
});
