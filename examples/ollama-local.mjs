// Run: node examples/ollama-local.mjs
// Needs Ollama on your machine: ollama pull llama3.2
// Optional: export OLLAMA_HOST=http://127.0.0.1:11434

import { chat } from '../dist/src/index.js';

process.env.OLLAMA_HOST ??= 'http://127.0.0.1:11434';

const res = await chat(
  [{ role: 'user', content: 'Say hello in one word.' }],
  { provider: 'ollama' },
);
console.log(res.text);
