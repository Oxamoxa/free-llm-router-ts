# free-llm-router-ts

[![CI](https://github.com/Oxamoxa/free-llm-router-ts/actions/workflows/ci.yml/badge.svg)](https://github.com/Oxamoxa/free-llm-router-ts/actions/workflows/ci.yml)

One `chat()` function for several AI providers. Switch provider with an
environment variable, and keep your code the same.

Supported providers: Google Gemini, Mistral, Groq, OpenRouter and Ollama (local).
The router tries the first enabled provider, then the next one on error or rate limit.

No external runtime dependency. Uses the built-in `fetch` of Node.js 18+.

## Install

```bash
npm install free-llm-router-ts
```

## Configuration

An adapter is enabled when its environment variable is set.

| Provider | Variable | Free tier (December 2026) | Default model |
| --- | --- | --- | --- |
| Gemini | `GEMINI_API_KEY` | Yes, with limits | `gemini-3.8-flash` |
| Mistral | `MISTRAL_API_KEY` | No. Free mode returns HTTP 402 | `mistral-small-latest` |
| Groq | `GROQ_API_KEY` | Yes, with limits | `openai/gpt-oss-20b` |
| OpenRouter | `OPENROUTER_API_KEY` | Yes, free models with limits | `openrouter/free` |
| Ollama | `OLLAMA_HOST` | Local, on your machine | `llama3.2` (or `OLLAMA_MODEL`) |

Free tiers and model names change often. Check the terms and limits of each
provider before you use it. This package does not bypass any limit or payment.

## Usage

```ts
import { chat, RouterError } from 'free-llm-router-ts';

const res = await chat([
  { role: 'system', content: 'You are a short assistant.' },
  { role: 'user', content: 'What is a solar eclipse?' },
]);

console.log(res.text);       // the answer
console.log(res.provider);   // "gemini", "groq", ...
console.log(res.model);      // the model that answered
```

### Options

```ts
await chat(messages, {
  provider: 'groq',      // force one provider, no fallback
  model: 'openai/gpt-oss-120b', // custom model for this provider
  temperature: 0.2,
  maxTokens: 300,
  signal: controller.signal, // AbortSignal
});

await chat(messages, {
  order: ['groq', 'openrouter', 'ollama'], // custom fallback order
});
```

Default order: `gemini`, `mistral`, `groq`, `openrouter`, `ollama`.
Only enabled providers are tried.

`signal` cancels the request with an `AbortSignal`. When a request is cancelled,
`chat()` stops and does not try the next provider.

### The `model` option

Model names are different for each provider. For example, `openai/gpt-oss-20b`
works on Groq, but not on Gemini.

- With `model` and `provider`: the call uses that model on that provider.
- With `model` and no `provider`: `chat()` throws a `ConfigError`. It does not
  send one model name to several providers.
- Without `model`: each provider in the fallback chain uses its own default
  model (see the table above). The `model` field of the response tells you
  which model answered.

### Gemini

```bash
export GEMINI_API_KEY=your_key
```

```ts
const res = await chat([{ role: 'user', content: 'Hello' }], { provider: 'gemini' });
```

Get a key at https://aistudio.google.com/apikey.

### Mistral

```bash
export MISTRAL_API_KEY=your_key
```

```ts
const res = await chat([{ role: 'user', content: 'Hello' }], { provider: 'mistral' });
```

Get a key at https://console.mistral.ai/api-keys. The Mistral API needs
billing or a paid plan. A Free mode key fails with HTTP 402 (code 2314).

### Groq

```bash
export GROQ_API_KEY=your_key
```

```ts
const res = await chat([{ role: 'user', content: 'Hello' }], { provider: 'groq' });
```

Get a key at https://console.groq.com/keys.

### OpenRouter

```bash
export OPENROUTER_API_KEY=your_key
```

```ts
const res = await chat([{ role: 'user', content: 'Hello' }], { provider: 'openrouter' });

// Or pick a specific free model:
const res2 = await chat([{ role: 'user', content: 'Hello' }], {
  provider: 'openrouter',
  model: 'google/gemma-4-31b-it:free',
});
```

Get a key at https://openrouter.ai/keys. The free model list changes. See
https://openrouter.ai/models?max_price=0.

### Ollama (local)

```bash
ollama pull llama3.2
export OLLAMA_HOST=http://127.0.0.1:11434
```

```ts
const res = await chat([{ role: 'user', content: 'Hello' }], { provider: 'ollama' });
```

Optional: set `OLLAMA_MODEL` to change the default model.

## Errors

- `ProviderError`: one provider failed. It has `provider`, and `status` when the API sent an HTTP status.
- `RouterError`: every provider failed. `err.failures` lists each message.
- `ConfigError`: no provider is enabled, unknown provider, invalid messages, or `model` without `provider`.

Error messages look like this:

```
All providers failed:
- gemini: rate limit reached (HTTP 429) - Quota exceeded
- groq: request failed (HTTP 500) - Server error
```

## Development

```bash
npm install
npm test
```

The 10 tests mock `fetch`. No network call is made.

## License

MIT
