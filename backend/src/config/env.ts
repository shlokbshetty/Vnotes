/**
 * Environment configuration
 * Centralized Zod-validated configuration management for backend.
 */

import crypto from 'crypto';
import { z } from 'zod';

const PLACEHOLDER_SECRETS = [
  'your-256-bit-jwt-secret-here',
  'dev-256-bit-secret-key-minimum-for-hmac-sha256-token-generation',
];

const TEST_DEFAULT_SECRET = crypto
  .createHash('sha256')
  .update('vnotes-vitest-local-test-key')
  .digest('hex');

const rawEnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  NODE_ENV: z.enum(['development', 'staging', 'production', 'test']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
  ELEVENLABS_API_KEY: z.string().default(''),
  DATABASE_PATH: z.string().min(1).default('src/data/vnotes.sqlite'),
  UPLOADS_DIR: z.string().min(1).default('uploads'),
  MAX_FILE_SIZE: z.coerce
    .number()
    .int()
    .positive()
    .default(500 * 1024 * 1024),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:3000'),
  JWT_SECRET: z.string().optional(),
  JWT_EXPIRATION: z.coerce.number().int().min(60).max(604800).default(86400),
  GOOGLE_OAUTH_CLIENT_ID: z.string().default(''),
  GOOGLE_OAUTH_CLIENT_SECRET: z.string().default(''),
  GOOGLE_OAUTH_CALLBACK_URI: z.string().default('http://localhost:3001/auth/oauth/callback'),
  RATE_LIMIT_GLOBAL_WINDOW: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 1000),
  RATE_LIMIT_GLOBAL_MAX: z.coerce.number().int().positive().default(120),
  RATE_LIMIT_OAUTH_WINDOW: z.coerce
    .number()
    .int()
    .positive()
    .default(5 * 60 * 1000),
  RATE_LIMIT_OAUTH_MAX: z.coerce.number().int().positive().default(5),
  RATE_LIMIT_LOGOUT_WINDOW: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60 * 1000),
  RATE_LIMIT_LOGOUT_MAX: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_UPLOAD_WINDOW: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60 * 1000),
  RATE_LIMIT_UPLOAD_MAX: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_AI_WINDOW: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60 * 1000),
  RATE_LIMIT_AI_MAX: z.coerce.number().int().positive().default(15),
  SUPABASE_URL: z.string().default(''),
  SUPABASE_ANON_KEY: z.string().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().default(''),
});

export interface AppConfig {
  PORT: number;
  NODE_ENV: 'development' | 'staging' | 'production' | 'test';
  LOG_LEVEL: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';
  ELEVENLABS_API_KEY: string;
  DATABASE_PATH: string;
  UPLOADS_DIR: string;
  MAX_FILE_SIZE: number;
  ALLOWED_AUDIO_TYPES: string[];
  ALLOWED_VIDEO_TYPES: string[];
  CORS_ORIGIN: string;
  CORS_ORIGINS: string[];
  JWT_SECRET: string;
  JWT_EXPIRATION: number;
  GOOGLE_OAUTH_CLIENT_ID: string;
  GOOGLE_OAUTH_CLIENT_SECRET: string;
  GOOGLE_OAUTH_CALLBACK_URI: string;
  RATE_LIMIT_GLOBAL_WINDOW: number;
  RATE_LIMIT_GLOBAL_MAX: number;
  RATE_LIMIT_OAUTH_WINDOW: number;
  RATE_LIMIT_OAUTH_MAX: number;
  RATE_LIMIT_LOGOUT_WINDOW: number;
  RATE_LIMIT_LOGOUT_MAX: number;
  RATE_LIMIT_UPLOAD_WINDOW: number;
  RATE_LIMIT_UPLOAD_MAX: number;
  RATE_LIMIT_AI_WINDOW: number;
  RATE_LIMIT_AI_MAX: number;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
}

function isWeakOrPlaceholderSecret(secret: string): boolean {
  const lowered = secret.toLowerCase();
  return (
    secret.length < 32 ||
    PLACEHOLDER_SECRETS.includes(secret) ||
    lowered.includes('example') ||
    lowered.includes('changeme')
  );
}

export function loadEnvConfig(rawEnv: Record<string, string | undefined> = process.env): AppConfig {
  const parsed = rawEnvSchema.parse(rawEnv);

  const origins = parsed.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 0 || origins.includes('*')) {
    throw new Error('CORS_ORIGIN must specify at least one explicit origin and cannot be "*".');
  }

  const primaryOrigin = origins[0];
  let jwtSecret = parsed.JWT_SECRET?.trim() || '';

  if (parsed.NODE_ENV === 'production') {
    if (
      !jwtSecret ||
      isWeakOrPlaceholderSecret(jwtSecret) ||
      jwtSecret.toLowerCase().includes('dev')
    ) {
      throw new Error(
        'FATAL: JWT_SECRET must be set to a cryptographically strong random string (min 32 chars) in production.'
      );
    }
    if (!primaryOrigin.startsWith('https://')) {
      throw new Error('FATAL: CORS_ORIGIN must use HTTPS in production.');
    }
  } else if (!jwtSecret) {
    // Ephemeral random secret in development; deterministic test secret across Vitest workers in test
    jwtSecret =
      parsed.NODE_ENV === 'test' ? TEST_DEFAULT_SECRET : crypto.randomBytes(32).toString('hex');
  } else if (jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long.');
  }

  return {
    PORT: parsed.PORT,
    NODE_ENV: parsed.NODE_ENV,
    LOG_LEVEL: parsed.LOG_LEVEL ?? (parsed.NODE_ENV === 'test' ? 'silent' : 'info'),
    ELEVENLABS_API_KEY: parsed.ELEVENLABS_API_KEY,
    DATABASE_PATH: parsed.DATABASE_PATH,
    UPLOADS_DIR: parsed.UPLOADS_DIR,
    MAX_FILE_SIZE: parsed.MAX_FILE_SIZE,
    ALLOWED_AUDIO_TYPES: [
      'audio/wav',
      'audio/mpeg',
      'audio/mp3',
      'audio/m4a',
      'audio/mp4',
      'audio/aac',
      'audio/flac',
      'audio/webm',
      'audio/ogg',
    ],
    ALLOWED_VIDEO_TYPES: [
      'video/mp4',
      'video/x-matroska',
      'video/mkv',
      'video/webm',
      'video/avi',
      'video/x-msvideo',
      'video/quicktime',
    ],
    CORS_ORIGIN: primaryOrigin,
    CORS_ORIGINS: origins,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRATION: parsed.JWT_EXPIRATION,
    GOOGLE_OAUTH_CLIENT_ID: parsed.GOOGLE_OAUTH_CLIENT_ID,
    GOOGLE_OAUTH_CLIENT_SECRET: parsed.GOOGLE_OAUTH_CLIENT_SECRET,
    GOOGLE_OAUTH_CALLBACK_URI: parsed.GOOGLE_OAUTH_CALLBACK_URI,
    RATE_LIMIT_GLOBAL_WINDOW: parsed.RATE_LIMIT_GLOBAL_WINDOW,
    RATE_LIMIT_GLOBAL_MAX: parsed.RATE_LIMIT_GLOBAL_MAX,
    RATE_LIMIT_OAUTH_WINDOW: parsed.RATE_LIMIT_OAUTH_WINDOW,
    RATE_LIMIT_OAUTH_MAX: parsed.RATE_LIMIT_OAUTH_MAX,
    RATE_LIMIT_LOGOUT_WINDOW: parsed.RATE_LIMIT_LOGOUT_WINDOW,
    RATE_LIMIT_LOGOUT_MAX: parsed.RATE_LIMIT_LOGOUT_MAX,
    RATE_LIMIT_UPLOAD_WINDOW: parsed.RATE_LIMIT_UPLOAD_WINDOW,
    RATE_LIMIT_UPLOAD_MAX: parsed.RATE_LIMIT_UPLOAD_MAX,
    RATE_LIMIT_AI_WINDOW: parsed.RATE_LIMIT_AI_WINDOW,
    RATE_LIMIT_AI_MAX: parsed.RATE_LIMIT_AI_MAX,
    SUPABASE_URL: parsed.SUPABASE_URL,
    SUPABASE_ANON_KEY: parsed.SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: parsed.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export const config: AppConfig = loadEnvConfig();

export const isProduction = config.NODE_ENV === 'production';
export const isDevelopment = config.NODE_ENV === 'development';
