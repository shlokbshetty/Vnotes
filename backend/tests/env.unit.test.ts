import { describe, it, expect } from 'vitest';
import { loadEnvConfig } from '../src/config/env';

describe('Environment Configuration Validation', () => {
  const validSecret = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';

  it('throws in production when JWT_SECRET is missing', () => {
    expect(() =>
      loadEnvConfig({
        NODE_ENV: 'production',
        CORS_ORIGIN: 'https://vnotes.example.com',
      })
    ).toThrow(/JWT_SECRET/);
  });

  it('throws in production when JWT_SECRET is weak or contains placeholder text', () => {
    expect(() =>
      loadEnvConfig({
        NODE_ENV: 'production',
        CORS_ORIGIN: 'https://vnotes.example.com',
        JWT_SECRET: 'dev-256-bit-secret-key-minimum-for-hmac-sha256-token-generation',
      })
    ).toThrow(/JWT_SECRET/);
  });

  it('throws in production when CORS_ORIGIN is not HTTPS', () => {
    expect(() =>
      loadEnvConfig({
        NODE_ENV: 'production',
        CORS_ORIGIN: 'http://vnotes.example.com',
        JWT_SECRET: validSecret,
      })
    ).toThrow(/CORS_ORIGIN/);
  });

  it('rejects wildcard CORS_ORIGIN', () => {
    expect(() =>
      loadEnvConfig({
        NODE_ENV: 'development',
        CORS_ORIGIN: '*',
      })
    ).toThrow(/CORS_ORIGIN/);
  });

  it('parses comma-separated CORS origins and rate limit overrides', () => {
    const cfg = loadEnvConfig({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'https://app.example.com, https://admin.example.com',
      JWT_SECRET: validSecret,
      RATE_LIMIT_UPLOAD_MAX: '42',
    });

    expect(cfg.CORS_ORIGIN).toBe('https://app.example.com');
    expect(cfg.CORS_ORIGINS).toEqual(['https://app.example.com', 'https://admin.example.com']);
    expect(cfg.RATE_LIMIT_UPLOAD_MAX).toBe(42);
  });
});
