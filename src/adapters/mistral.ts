import { createOpenAICompatibleAdapter } from './openai-compatible.js';

// Note: the Mistral API is not free. Free mode returns HTTP 402 (code 2314).
export const mistralAdapter = createOpenAICompatibleAdapter({
  name: 'mistral',
  apiKeyEnv: 'MISTRAL_API_KEY',
  url: 'https://api.mistral.ai/v1/chat/completions',
  defaultModel: 'mistral-small-latest',
});
