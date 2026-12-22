import type { Adapter, ProviderName } from '../types.js';
import { geminiAdapter } from './gemini.js';
import { groqAdapter } from './groq.js';
import { mistralAdapter } from './mistral.js';
import { ollamaAdapter } from './ollama.js';
import { openrouterAdapter } from './openrouter.js';

export const adapterByName: Record<ProviderName, Adapter> = {
  gemini: geminiAdapter,
  mistral: mistralAdapter,
  groq: groqAdapter,
  openrouter: openrouterAdapter,
  ollama: ollamaAdapter,
};

// Default fallback order.
export const DEFAULT_ORDER: ProviderName[] = ['gemini', 'mistral', 'groq', 'openrouter', 'ollama'];
