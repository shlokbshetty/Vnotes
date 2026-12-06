/**
 * Structured logging utility
 * Provides consistent logging across the application
 */

type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

const getTimestamp = () => new Date().toISOString();

const log = (level: LogLevel, message: string, data?: unknown): void => {
  const timestamp = getTimestamp();

  if (level === 'ERROR') {
    console.error(`[${timestamp}] [${level}] ${message}`, data ?? '');
  } else if (level === 'WARN') {
    console.warn(`[${timestamp}] [${level}] ${message}`, data ?? '');
  } else {
    console.log(`[${timestamp}] [${level}] ${message}`, data ?? '');
  }
};

export const logger = {
  info: (message: string, data?: unknown) => log('INFO', message, data),
  warn: (message: string, data?: unknown) => log('WARN', message, data),
  error: (message: string, data?: unknown) => log('ERROR', message, data),
  debug: (message: string, data?: unknown) => log('DEBUG', message, data),
};
