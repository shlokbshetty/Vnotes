/**
 * Structured logging utility powered by Pino.
 * Preserves the application logger interface while emitting structured JSON logs
 * and redacting sensitive tokens, cookies, and authorization headers.
 */

import pino from 'pino';
import { config } from '../config/env';

export const pinoLogger = pino({
  level: config.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      '*.token',
      '*.sessionToken',
      '*.accessToken',
      '*.idToken',
      '*.password',
      '*.secret',
      '*.apiKey',
      'tokenIdentifier',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'vnotes-backend',
    env: config.NODE_ENV,
  },
});

function formatMeta(data?: unknown): Record<string, unknown> {
  if (data === undefined || data === null) {
    return {};
  }
  if (data instanceof Error) {
    return { err: { name: data.name, message: data.message, stack: data.stack } };
  }
  if (typeof data === 'object' && !Array.isArray(data)) {
    return data as Record<string, unknown>;
  }
  return { detail: data };
}

export const logger = {
  info: (message: string, data?: unknown): void => {
    pinoLogger.info(formatMeta(data), message);
  },
  warn: (message: string, data?: unknown): void => {
    pinoLogger.warn(formatMeta(data), message);
  },
  error: (message: string, data?: unknown): void => {
    pinoLogger.error(formatMeta(data), message);
  },
  debug: (message: string, data?: unknown): void => {
    pinoLogger.debug(formatMeta(data), message);
  },
};
