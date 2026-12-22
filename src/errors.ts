import type { ProviderName } from './types.js';

/** One provider call failed. The message is written for humans. */
export class ProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: ProviderName,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export interface Failure {
  provider: ProviderName;
  message: string;
}

/** Every provider in the chain failed. */
export class RouterError extends Error {
  constructor(public readonly failures: Failure[]) {
    const lines = failures.map((f) => `- ${f.message}`).join('\n');
    super(`All providers failed:\n${lines}`);
    this.name = 'RouterError';
  }
}

/** The request or the environment is not valid (no key, empty messages, ...). */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}
