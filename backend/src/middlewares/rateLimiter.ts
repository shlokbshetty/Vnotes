/**
 * Rate Limiting Middleware
 * Configures tiered rate limiters wired to validated environment settings.
 */

import { rateLimit, RateLimitRequestHandler } from 'express-rate-limit';
import { Request, Response } from 'express';
import { config } from '../config/env';
import { logger } from '../utils/logger';

function getRetryAfterSeconds(req: Request, fallbackSeconds: number): number {
  const resetTime = (req as Request & { rateLimit?: { resetTime?: Date | number } }).rateLimit
    ?.resetTime;
  if (!resetTime) return fallbackSeconds;
  const resetMs = resetTime instanceof Date ? resetTime.getTime() : resetTime;
  return Math.max(1, Math.ceil((resetMs - Date.now()) / 1000));
}

function createRateLimitHandler(message: string, fallbackSeconds: number, logLabel: string) {
  return (req: Request, res: Response) => {
    logger.warn(logLabel, {
      ip: req.ip,
      path: req.path,
    });
    const retryAfter = getRetryAfterSeconds(req, fallbackSeconds);

    res.status(429).json({
      success: false,
      message,
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfter,
      timestamp: new Date().toISOString(),
    });
  };
}

/**
 * Rate limiter for OAuth endpoint (default: 5 attempts per IP per 5 minutes).
 */
export const oauthLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: config.RATE_LIMIT_OAUTH_WINDOW,
  max: config.RATE_LIMIT_OAUTH_MAX,
  message: 'Too many OAuth attempts from this IP, please try again after 5 minutes',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => req.path === '/health',
  handler: createRateLimitHandler(
    'Too many OAuth attempts from this IP, please try again after 5 minutes',
    Math.ceil(config.RATE_LIMIT_OAUTH_WINDOW / 1000),
    'OAuth rate limit exceeded'
  ),
});

/**
 * Rate limiter for logout endpoint (default: 10 attempts per IP per hour).
 */
export const logoutLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: config.RATE_LIMIT_LOGOUT_WINDOW,
  max: config.RATE_LIMIT_LOGOUT_MAX,
  message: 'Too many logout attempts from this IP, please try again after 1 hour',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => req.path === '/health',
  handler: createRateLimitHandler(
    'Too many logout attempts from this IP, please try again after 1 hour',
    Math.ceil(config.RATE_LIMIT_LOGOUT_WINDOW / 1000),
    'Logout rate limit exceeded'
  ),
});

/**
 * Global API rate limiter protecting general endpoints (default: 120 req/min).
 * Skips health checks and automated test runs unless explicitly mounted directly.
 */
export const apiLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: config.RATE_LIMIT_GLOBAL_WINDOW,
  max: config.RATE_LIMIT_GLOBAL_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => config.NODE_ENV === 'test' || req.path === '/health',
  handler: createRateLimitHandler(
    'Too many API requests, please slow down and try again shortly',
    Math.ceil(config.RATE_LIMIT_GLOBAL_WINDOW / 1000),
    'Global API rate limit exceeded'
  ),
});

/**
 * Rate limiter for media file uploads (default: 20 uploads per 15 minutes).
 */
export const uploadLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: config.RATE_LIMIT_UPLOAD_WINDOW,
  max: config.RATE_LIMIT_UPLOAD_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.NODE_ENV === 'test',
  handler: createRateLimitHandler(
    'Too many uploads from this IP, please try again later',
    Math.ceil(config.RATE_LIMIT_UPLOAD_WINDOW / 1000),
    'Upload rate limit exceeded'
  ),
});

/**
 * Rate limiter for costly AI transcription and summarization endpoints (default: 15 per 15 minutes).
 */
export const aiLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: config.RATE_LIMIT_AI_WINDOW,
  max: config.RATE_LIMIT_AI_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.NODE_ENV === 'test',
  handler: createRateLimitHandler(
    'Too many transcription or summary requests, please try again later',
    Math.ceil(config.RATE_LIMIT_AI_WINDOW / 1000),
    'AI endpoint rate limit exceeded'
  ),
});

/**
 * Rate limiter for email/password authentication endpoints (15 attempts per 15 minutes).
 */
export const passwordAuthLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.NODE_ENV === 'test',
  handler: createRateLimitHandler(
    'Too many authentication attempts, please try again in 15 minutes',
    900,
    'Password auth rate limit exceeded'
  ),
});
