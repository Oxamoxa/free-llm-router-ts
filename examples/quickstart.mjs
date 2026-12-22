// Run: node examples/quickstart.mjs
// Set at least one key first, for example: export GROQ_API_KEY=your_key
// If the package is installed, replace the import with 'free-llm-router-ts'.

import { chat, RouterError } from '../dist/src/index.js';

try {
  const res = await chat([
    { role: 'system', content: 'Answer in one short sentence.' },
    { role: 'user', content: 'Why is the sky blue?' },
  ]);
  console.log(`[${res.provider} / ${res.model}] ${res.text}`);
} catch (err) {
  if (err instanceof RouterError) {
    console.error('Every provider failed:\n' + err.message);
  } else {
    console.error(err.message);
  }
  process.exit(1);
}
