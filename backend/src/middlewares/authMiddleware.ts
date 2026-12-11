/**
 * Authentication Middleware
 *
 * Express middleware for validating session tokens on protected routes.
 * - Extracts Bearer token from Authorization header
 * - Validates token signature and expiration
 * - Checks token revocation status
 * - Attaches user information to request context
 */

import { Request, Response, NextFunction } from 'express';
import {
  validateSessionToken,
  extractUserId,
  extractEmail,
  extractGoogleId,
  JWTValidationError,
} from '../services/authService';
import { isSessionRevoked } from '../utils/sessionStore';
import { logger } from '../utils/logger';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      email?: string;
      googleId?: string;
      sessionToken?: string;
    }
  }
}

function sendAuthError(res: Response, status: number, message: string, code: string): void {
  res.status(status).json({
    success: false,
    message,
    code,
    timestamp: new Date().toISOString(),
  });
}

function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2) {
    return null;
  }

  const [scheme, token] = parts;
  if ((scheme !== 'Bearer' && scheme !== 'bearer') || !token) {
    return null;
  }

  return token;
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization;
    const cookieToken =
      typeof req.cookies?.vnotes_session === 'string' && req.cookies.vnotes_session.trim()
        ? req.cookies.vnotes_session.trim()
        : null;

    let token: string | null = null;

    if (authHeader !== undefined) {
      if (typeof authHeader === 'string' && !authHeader.trim()) {
        logger.warn('Missing Authorization header', {
          path: req.path,
          method: req.method,
        });
        sendAuthError(
          res,
          401,
          'Unauthorized: Missing Authorization header',
          'MISSING_AUTH_HEADER'
        );
        return;
      }

      token = extractBearerToken(authHeader);
      if (!token) {
        logger.warn('Malformed Authorization header', {
          path: req.path,
          method: req.method,
          header: authHeader.substring(0, 10) + '...',
        });
        sendAuthError(
          res,
          400,
          'Malformed Authorization header. Expected: Bearer <token>',
          'MALFORMED_AUTH_HEADER'
        );
        return;
      }
    } else if (cookieToken) {
      token = cookieToken;
    } else {
      logger.warn('Missing Authorization header', {
        path: req.path,
        method: req.method,
      });
      sendAuthError(res, 401, 'Unauthorized: Missing Authorization header', 'MISSING_AUTH_HEADER');
      return;
    }

    if (isSessionRevoked(token)) {
      logger.warn('Revoked token used', {
        path: req.path,
        method: req.method,
        tokenPrefix: token.substring(0, 10),
      });
      sendAuthError(res, 401, 'Session has been revoked', 'TOKEN_REVOKED');
      return;
    }

    const payload = validateSessionToken(token);
    const userId = extractUserId(payload);
    const email = extractEmail(payload);
    const googleId = extractGoogleId(payload);

    req.userId = userId;
    req.email = email;
    req.googleId = googleId;
    req.sessionToken = token;

    logger.debug('Token validated successfully', {
      userId,
      email,
      path: req.path,
    });

    next();
  } catch (error) {
    if (error instanceof JWTValidationError) {
      const statusCode = error.getHttpStatus();
      const errorCode = `JWT_${error.type}`;

      logger.warn('JWT validation failed', {
        type: error.type,
        message: error.message,
        path: req.path,
        method: req.method,
      });

      sendAuthError(res, statusCode, 'Session validation failed. Please log in again.', errorCode);
      return;
    }

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Unexpected error during token validation', {
      error: errorMessage,
      path: req.path,
      method: req.method,
    });

    sendAuthError(
      res,
      401,
      'Session validation failed. Please log in again.',
      'TOKEN_VALIDATION_FAILED'
    );
  }
}

export function optionalAuthMiddleware(req: Request, _res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization;
    const cookieToken =
      typeof req.cookies?.vnotes_session === 'string' && req.cookies.vnotes_session.trim()
        ? req.cookies.vnotes_session.trim()
        : null;

    const token = authHeader ? extractBearerToken(authHeader) : cookieToken;
    if (!token || isSessionRevoked(token)) {
      return next();
    }

    const payload = validateSessionToken(token);
    req.userId = extractUserId(payload);
    req.email = extractEmail(payload);
    req.googleId = extractGoogleId(payload);
    req.sessionToken = token;

    logger.debug('Optional auth token validated', { userId: req.userId });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.debug('Optional auth validation skipped', { error: errorMessage });
  }

  next();
}
