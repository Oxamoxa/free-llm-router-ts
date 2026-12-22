import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { chat, ConfigError, RouterError } from '../src/index.js';

// --- Test helpers: replace global fetch with a fake function. ---

const realFetch = globalThis.fetch;
let calls: { url: string; init: RequestInit }[] = [];

function mockFetch(responder: (url: string, init: RequestInit) => Response | Promise<Response>) {
  calls = [];
  globalThis.fetch = (async (input: any, init: RequestInit = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    calls.push({ url, init });
    return responder(url, init);
  }) as typeof fetch;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function openAIOk(text: string, model: string): Response {
  return json(200, { model, choices: [{ message: { role: 'assistant', content: text } }] });
}

const ENV_KEYS = [
  'GEMINI_API_KEY',
  'MISTRAL_API_KEY',
  'GROQ_API_KEY',
  'OPENROUTER_API_KEY',
  'OLLAMA_HOST',
  'OLLAMA_MODEL',
];

afterEach(() => {
  globalThis.fetch = realFetch;
  for (const key of ENV_KEYS) delete process.env[key];
});

const user = [{ role: 'user' as const, content: 'Hello' }];

// 1. Gemini adapter
test('gemini: sends the key and reads the text', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  mockFetch(() => json(200, { candidates: [{ content: { parts: [{ text: 'Hi from Gemini' }] } }] }));

  const res = await chat(user, { provider: 'gemini' });

  assert.equal(res.text, 'Hi from Gemini');
  assert.equal(res.provider, 'gemini');
  assert.equal(res.model, 'gemini-3.8-flash');
  assert.match(calls[0].url, /gemini-3\.8-flash:generateContent$/);
  assert.equal((calls[0].init.headers as Record<string, string>)['x-goog-api-key'], 'test-key');
});

// 2. Mistral adapter
test('mistral: sends the model and reads the text', async () => {
  process.env.MISTRAL_API_KEY = 'test-key';
  mockFetch(() => openAIOk('Hi from Mistral', 'mistral-small-latest'));

  const res = await chat(user, { provider: 'mistral' });

  assert.equal(res.text, 'Hi from Mistral');
  assert.equal(res.provider, 'mistral');
  assert.match(calls[0].url, /api\.mistral\.ai\/v1\/chat\/completions$/);
  assert.equal(JSON.parse(String(calls[0].init.body)).model, 'mistral-small-latest');
});

// 3. Groq adapter
test('groq: reads the text and uses the default model', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  mockFetch(() => openAIOk('Hi from Groq', 'openai/gpt-oss-20b'));

  const res = await chat(user, { provider: 'groq' });

  assert.equal(res.text, 'Hi from Groq');
  assert.equal(res.provider, 'groq');
  assert.match(calls[0].url, /api\.groq\.com\/openai\/v1\/chat\/completions$/);
  assert.equal(JSON.parse(String(calls[0].init.body)).model, 'openai/gpt-oss-20b');
});

// 4. OpenRouter adapter
test('openrouter: reads the text and uses the free router model', async () => {
  process.env.OPENROUTER_API_KEY = 'test-key';
  mockFetch(() => openAIOk('Hi from OpenRouter', 'openrouter/free'));

  const res = await chat(user, { provider: 'openrouter' });

  assert.equal(res.text, 'Hi from OpenRouter');
  assert.equal(res.provider, 'openrouter');
  assert.match(calls[0].url, /openrouter\.ai\/api\/v1\/chat\/completions$/);
  assert.equal(JSON.parse(String(calls[0].init.body)).model, 'openrouter/free');
});

// 5. Ollama adapter
test('ollama: sends a non-stream request and reads message.content', async () => {
  process.env.OLLAMA_HOST = 'http://localhost:11434/';
  mockFetch(() => json(200, { model: 'llama3.2', message: { role: 'assistant', content: 'Hi from Ollama' } }));

  const res = await chat(user, { provider: 'ollama' });

  assert.equal(res.text, 'Hi from Ollama');
  assert.equal(res.provider, 'ollama');
  assert.equal(calls[0].url, 'http://localhost:11434/api/chat');
  assert.equal(JSON.parse(String(calls[0].init.body)).stream, false);
});

// 6. Router uses the first enabled provider
test('router: uses the first enabled provider', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GROQ_API_KEY = 'test-key';
  mockFetch(() => json(200, { candidates: [{ content: { parts: [{ text: 'first' }] } }] }));

  const res = await chat(user);

  assert.equal(res.text, 'first');
  assert.equal(res.provider, 'gemini');
  assert.equal(calls.length, 1);
});

// 7. Router falls back on a rate limit (429)
test('router: falls back to the next provider on HTTP 429', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GROQ_API_KEY = 'test-key';
  mockFetch((url) =>
    url.includes('googleapis')
      ? json(429, { error: { message: 'Quota exceeded' } })
      : openAIOk('fallback ok', 'openai/gpt-oss-20b'),
  );

  const res = await chat(user);

  assert.equal(res.text, 'fallback ok');
  assert.equal(res.provider, 'groq');
  assert.equal(calls.length, 2);
});

// 8. Router falls back on a network error
test('router: falls back to the next provider on a network error', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GROQ_API_KEY = 'test-key';
  mockFetch((url) => {
    if (url.includes('googleapis')) throw new TypeError('fetch failed');
    return openAIOk('after network error', 'openai/gpt-oss-20b');
  });

  const res = await chat(user);

  assert.equal(res.text, 'after network error');
  assert.equal(res.provider, 'groq');
  assert.equal(calls.length, 2);
});

// 9. All providers fail: readable RouterError
test('router: throws a readable RouterError when all providers fail', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GROQ_API_KEY = 'test-key';
  mockFetch((url) =>
    url.includes('googleapis')
      ? json(429, { error: { message: 'Quota exceeded' } })
      : json(500, { error: { message: 'Server error' } }),
  );

  await assert.rejects(
    () => chat(user),
    (err: unknown) => {
      assert.ok(err instanceof RouterError);
      assert.equal(err.failures.length, 2);
      assert.match(err.message, /gemini: rate limit reached \(HTTP 429\)/);
      assert.match(err.message, /groq: request failed \(HTTP 500\)/);
      return true;
    },
  );
});

// 10. Configuration errors
test('router: gives a clear error when no provider is enabled or the request is bad', async () => {
  await assert.rejects(
    () => chat(user),
    (err: unknown) => err instanceof ConfigError && /No provider is enabled/.test(err.message),
  );

  process.env.GROQ_API_KEY = 'test-key';
  await assert.rejects(
    () => chat(user, { provider: 'gemini' }),
    (err: unknown) => err instanceof ConfigError && /"gemini" is not enabled/.test(err.message),
  );

  await assert.rejects(
    () => chat([]),
    (err: unknown) => err instanceof ConfigError && /non-empty array/.test(err.message),
  );

  // A custom model needs one provider, because model names differ per provider.
  await assert.rejects(
    () => chat(user, { model: 'openai/gpt-oss-120b' }),
    (err: unknown) => err instanceof ConfigError && /needs "provider"/.test(err.message),
  );

  // With a provider, the custom model is sent.
  mockFetch(() => openAIOk('custom model ok', 'openai/gpt-oss-120b'));
  const res = await chat(user, { provider: 'groq', model: 'openai/gpt-oss-120b' });
  assert.equal(res.text, 'custom model ok');
  assert.equal(JSON.parse(String(calls[0].init.body)).model, 'openai/gpt-oss-120b');

  // Unknown provider name in a custom order.
  await assert.rejects(
    () => chat(user, { order: ['nope' as any] }),
    (err: unknown) => err instanceof ConfigError && /Unknown provider "nope"/.test(err.message),
  );

  // A message needs a valid role and a text content.
  await assert.rejects(
    () => chat([{ role: 'tool' as any, content: 'x' }]),
    (err: unknown) => err instanceof ConfigError && /Each message needs a role/.test(err.message),
  );

  // A cancelled request stops the router and does not try the next provider.
  process.env.OPENROUTER_API_KEY = 'test-key';
  const controller = new AbortController();
  controller.abort();
  mockFetch(() => {
    throw new DOMException('Aborted', 'AbortError');
  });
  await assert.rejects(
    () => chat(user, { order: ['groq', 'openrouter'], signal: controller.signal }),
    (err: unknown) => !(err instanceof RouterError) && (err as Error).name === 'AbortError',
  );
  assert.equal(calls.length, 1);

  // HTTP 401: refused API key.
  mockFetch(() => json(401, { error: { message: 'Invalid API key' } }));
  await assert.rejects(
    () => chat(user, { provider: 'groq' }),
    (err: unknown) =>
      err instanceof RouterError &&
      /groq: API key refused \(HTTP 401\) - Invalid API key/.test(err.message),
  );

  // HTTP 402: payment or credits required (Mistral free mode).
  process.env.MISTRAL_API_KEY = 'test-key';
  mockFetch(() => json(402, { error: { message: 'You need a subscription to access this API.' } }));
  await assert.rejects(
    () => chat(user, { provider: 'mistral' }),
    (err: unknown) =>
      err instanceof RouterError &&
      /mistral: payment or credits required \(HTTP 402\) - You need a subscription/.test(err.message),
  );

  // The response is not valid JSON.
  mockFetch(() => new Response('not json', { status: 200 }));
  await assert.rejects(
    () => chat(user, { provider: 'groq' }),
    (err: unknown) =>
      err instanceof RouterError && /groq: the response is not valid JSON/.test(err.message),
  );

  // Gemini blocked the prompt for safety.
  process.env.GEMINI_API_KEY = 'test-key';
  mockFetch(() => json(200, { promptFeedback: { blockReason: 'SAFETY' } }));
  await assert.rejects(
    () => chat(user, { provider: 'gemini' }),
    (err: unknown) =>
      err instanceof RouterError &&
      /gemini: no text in response \(prompt blocked: SAFETY\)/.test(err.message),
  );
});
