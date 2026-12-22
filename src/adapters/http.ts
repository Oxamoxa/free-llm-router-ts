import { ProviderError } from '../errors.js';
import type { ProviderName } from '../types.js';

// Read a readable error message from common API error shapes.
function errorDetail(data: unknown): string | undefined {
  if (data && typeof data === 'object') {
    const obj = data as Record<string, any>;
    if (typeof obj.error === 'string') return obj.error;
    if (obj.error && typeof obj.error.message === 'string') return obj.error.message;
    if (typeof obj.message === 'string') return obj.message;
    if (typeof obj.detail === 'string') return obj.detail;
  }
  return undefined;
}

// POST JSON and return the parsed body. Throws ProviderError on failure.
// On abort, the original abort error is rethrown.
export async function requestJson(
  provider: ProviderName,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
): Promise<any> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    throw new ProviderError(`${provider}: network error (${msg})`, provider);
  }

  const raw = await res.text();
  let data: any;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = undefined;
  }

  if (!res.ok) {
    const hint =
      res.status === 429 ? 'rate limit reached' :
      res.status === 401 || res.status === 403 ? 'API key refused' :
      res.status === 402 ? 'payment or credits required' :
      'request failed';
    const detail = errorDetail(data) ?? raw.slice(0, 200);
    throw new ProviderError(
      `${provider}: ${hint} (HTTP ${res.status})${detail ? ` - ${detail}` : ''}`,
      provider,
      res.status,
    );
  }

  if (data === undefined) {
    throw new ProviderError(`${provider}: the response is not valid JSON`, provider, res.status);
  }
  return data;
}
