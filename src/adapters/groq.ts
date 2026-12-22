import { createOpenAICompatibleAdapter } from './openai-compatible.js';

export const groqAdapter = createOpenAICompatibleAdapter({
  name: 'groq',
  apiKeyEnv: 'GROQ_API_KEY',
  url: 'https://api.groq.com/openai/v1/chat/completions',
  defaultModel: 'openai/gpt-oss-20b',
});
