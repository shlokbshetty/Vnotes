/**
 * Authentication Routes
 * Handles Google OAuth, email/password auth, password reset, and cookie/JWT session management.
 */

import express, { Request, Response } from 'express';
import { z } from 'zod';
import { config, isProduction } from '../config/env';
import { completeOAuthFlow } from '../services/oauthService';
import {
  generateSessionToken,
  createSessionResponse,
  createErrorResponse,
  validateSessionToken,
} from '../services/authService';
import {
  AuthConflictError,
  InvalidCredentialsError,
  authenticateEmailUser,
  changePassword,
  consumePasswordResetToken,
  createEmailUser,
  createPasswordResetToken,
  upsertGoogleUser,
} from '../services/userService';
import { sendPasswordResetEmail, sendWelcomeEmail } from '../services/emailService';
import { authMiddleware } from '../middlewares/authMiddleware';
import { oauthLimiter, logoutLimiter, passwordAuthLimiter } from '../middlewares/rateLimiter';
import { validate } from '../middlewares/validate';
import { revokeSession } from '../utils/sessionStore';
import { logger } from '../utils/logger';
import { categorizeOAuthError } from '../utils/errorHandler';

const router = express.Router();

const SESSION_COOKIE_NAME = 'vnotes_session';

const registerBodySchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').max(255),
  password: z.string().min(8, 'Password must be at least 8 characters long').max(128),
  name: z.string().trim().min(1, 'Name is required').max(80),
});

const loginBodySchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').max(255),
  password: z.string().min(1, 'Password is required').max(128),
});

const forgotPasswordBodySchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').max(255),
});

const resetPasswordBodySchema = z.object({
  token: z.string().trim().min(1, 'Reset token is required').max(256),
  password: z.string().min(8, 'New password must be at least 8 characters long').max(128),
});

const changePasswordBodySchema = z.object({
  currentPassword: z.string().max(128).default(''),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long').max(128),
});

function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: config.JWT_EXPIRATION * 1000,
    path: '/',
  });
}

function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
  });
}

/**
 * POST /auth/register
 * Create a new account using email and password.
 */
router.post(
  '/register',
  passwordAuthLimiter,
  validate({ body: registerBodySchema }),
  async (req: Request, res: Response) => {
    try {
      const { email, password, name } = req.body as z.infer<typeof registerBodySchema>;
      const user = createEmailUser({ email, password, name });
      const sessionToken = generateSessionToken(user.user_id, user.user_id, user.email);

      setSessionCookie(res, sessionToken);
      await sendWelcomeEmail(user.email, user.name);

      return res.status(201).json(createSessionResponse(sessionToken, user));
    } catch (error) {
      if (error instanceof AuthConflictError) {
        return res.status(409).json(createErrorResponse(error.message, 'EMAIL_ALREADY_EXISTS'));
      }
      logger.error('Registration error', {
        error: error instanceof Error ? error.message : String(error),
      });
      return res
        .status(500)
        .json(createErrorResponse('Failed to register account', 'REGISTER_ERROR'));
    }
  }
);

/**
 * POST /auth/login
 * Sign in with email and password.
 */
router.post(
  '/login',
  passwordAuthLimiter,
  validate({ body: loginBodySchema }),
  async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body as z.infer<typeof loginBodySchema>;
      const user = authenticateEmailUser(email, password);
      const sessionToken = generateSessionToken(
        user.google_id || user.user_id,
        user.user_id,
        user.email
      );

      setSessionCookie(res, sessionToken);
      return res.status(200).json(createSessionResponse(sessionToken, user));
    } catch (error) {
      if (error instanceof InvalidCredentialsError) {
        return res.status(401).json(createErrorResponse(error.message, 'INVALID_CREDENTIALS'));
      }
      logger.error('Login error', {
        error: error instanceof Error ? error.message : String(error),
      });
      return res.status(500).json(createErrorResponse('Failed to sign in', 'LOGIN_ERROR'));
    }
  }
);

/**
 * POST /auth/forgot-password
 * Generate a 1-hour password reset token and dispatch reset email notification.
 */
router.post(
  '/forgot-password',
  passwordAuthLimiter,
  validate({ body: forgotPasswordBodySchema }),
  async (req: Request, res: Response) => {
    try {
      const { email } = req.body as z.infer<typeof forgotPasswordBodySchema>;
      const created = createPasswordResetToken(email);

      if (created) {
        const resetUrl = `${config.CORS_ORIGIN}/reset-password?token=${encodeURIComponent(created.token)}`;
        await sendPasswordResetEmail(created.user.email, resetUrl);
      }

      return res.status(200).json({
        success: true,
        message: 'If an account exists for that email, reset instructions have been sent.',
        ...(created && !isProduction ? { devResetToken: created.token } : {}),
      });
    } catch (error) {
      logger.error('Forgot password error', {
        error: error instanceof Error ? error.message : String(error),
      });
      return res
        .status(500)
        .json(
          createErrorResponse('Failed to process password reset request', 'RESET_REQUEST_ERROR')
        );
    }
  }
);

/**
 * POST /auth/reset-password
 * Verify and consume a password reset token to set a new password.
 */
router.post(
  '/reset-password',
  passwordAuthLimiter,
  validate({ body: resetPasswordBodySchema }),
  async (req: Request, res: Response) => {
    try {
      const { token, password } = req.body as z.infer<typeof resetPasswordBodySchema>;
      const updated = consumePasswordResetToken(token, password);

      if (!updated) {
        return res
          .status(400)
          .json(createErrorResponse('Reset link is invalid or has expired', 'INVALID_RESET_TOKEN'));
      }

      return res.status(200).json({
        success: true,
        message: 'Your password has been updated. You can now sign in.',
      });
    } catch (error) {
      logger.error('Reset password error', {
        error: error instanceof Error ? error.message : String(error),
      });
      return res
        .status(500)
        .json(createErrorResponse('Failed to reset password', 'RESET_PASSWORD_ERROR'));
    }
  }
);

/**
 * POST /auth/change-password
 * Update password for the currently signed-in user.
 */
router.post(
  '/change-password',
  authMiddleware,
  validate({ body: changePasswordBodySchema }),
  (req: Request, res: Response) => {
    try {
      if (!req.userId) {
        return res
          .status(401)
          .json(createErrorResponse('Authentication required', 'MISSING_AUTH_CONTEXT'));
      }
      const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordBodySchema>;
      changePassword(req.userId, currentPassword, newPassword);

      return res.status(200).json({
        success: true,
        message: 'Password updated successfully',
      });
    } catch (error) {
      if (error instanceof InvalidCredentialsError) {
        return res.status(400).json(createErrorResponse(error.message, 'INVALID_CURRENT_PASSWORD'));
      }
      logger.error('Change password error', {
        error: error instanceof Error ? error.message : String(error),
      });
      return res
        .status(500)
        .json(createErrorResponse('Failed to update password', 'CHANGE_PASSWORD_ERROR'));
    }
  }
);

/**
 * POST /auth/oauth
 * Complete Google OAuth flow by exchanging authorization code for session token.
 */
router.post('/oauth', oauthLimiter, async (req: Request, res: Response) => {
  try {
    const { code } = req.body;

    if (!code || typeof code !== 'string' || !code.trim()) {
      logger.warn('OAuth endpoint called without authorization code');
      return res
        .status(400)
        .json(createErrorResponse('Authorization code is required', 'MISSING_AUTH_CODE'));
    }

    if (code.length > 2048) {
      logger.warn('OAuth endpoint called with oversized authorization code');
      return res
        .status(400)
        .json(createErrorResponse('Invalid authorization code format', 'VALIDATION_ERROR'));
    }

    logger.info('Processing OAuth authorization code');

    let oauthResult;
    try {
      oauthResult = await completeOAuthFlow(code);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorName = error instanceof Error ? error.name : 'UnknownError';

      logger.error('OAuth flow failed', {
        errorName,
        errorMessage,
      });

      const errorInfo = categorizeOAuthError(error);

      logger.warn('OAuth flow failed', {
        statusCode: errorInfo.statusCode,
        errorCode: errorInfo.code,
        internalMessage: errorMessage,
        codePrefix: code?.substring(0, 5),
      });

      return res
        .status(errorInfo.statusCode)
        .json(createErrorResponse(errorInfo.message, errorInfo.code));
    }

    const { userProfile } = oauthResult;
    const persistedUser = upsertGoogleUser(userProfile);

    let sessionToken: string;
    try {
      sessionToken = generateSessionToken(
        userProfile.google_id,
        persistedUser.user_id,
        persistedUser.email
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('Session token generation failed', {
        internalMessage: errorMessage,
        user_id: persistedUser.user_id,
        email: persistedUser.email,
      });
      return res
        .status(500)
        .json(createErrorResponse('Failed to complete authentication', 'TOKEN_GENERATION_ERROR'));
    }

    setSessionCookie(res, sessionToken);
    const response = createSessionResponse(sessionToken, persistedUser);

    logger.info('OAuth authentication successful', {
      user_id: persistedUser.user_id,
      email: persistedUser.email,
    });

    return res.status(200).json(response);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    logger.error('Unexpected error in OAuth endpoint', {
      internalMessage: errorMessage,
      stack: error instanceof Error ? error.stack : undefined,
    });

    return res
      .status(500)
      .json(createErrorResponse('Authentication service error', 'INTERNAL_ERROR'));
  }
});

/**
 * POST /auth/logout
 * Logout user by revoking session token and clearing the session cookie.
 */
router.post('/logout', logoutLimiter, authMiddleware, async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    const token =
      req.sessionToken ||
      (authHeader ? authHeader.split(' ')[1] : undefined) ||
      (typeof req.cookies?.[SESSION_COOKIE_NAME] === 'string'
        ? req.cookies[SESSION_COOKIE_NAME]
        : undefined);

    if (!token) {
      logger.warn('Logout called without valid session token');
      return res
        .status(401)
        .json(createErrorResponse('Missing session token', 'MISSING_AUTH_HEADER'));
    }

    const userId = req.userId;
    if (!userId) {
      logger.error('UserId not found in request context after authMiddleware');
      return res.status(500).json(createErrorResponse('Internal server error', 'INTERNAL_ERROR'));
    }

    let expiresAt: string;
    try {
      const payload = validateSessionToken(token);
      expiresAt = new Date(payload.exp * 1000).toISOString();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('Failed to extract expiration from validated token', {
        internalMessage: errorMessage,
        userId,
      });
      return res
        .status(500)
        .json(createErrorResponse('Failed to complete logout', 'INTERNAL_ERROR'));
    }

    try {
      revokeSession(token, userId, expiresAt);
      logger.info('User logged out successfully', { userId });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('Failed to revoke session in store', {
        userId,
        internalMessage: errorMessage,
      });
    }

    clearSessionCookie(res);

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    logger.error('Unexpected error in logout endpoint', {
      internalMessage: errorMessage,
      stack: error instanceof Error ? error.stack : undefined,
    });

    return res.status(500).json(createErrorResponse('Failed to complete logout', 'INTERNAL_ERROR'));
  }
});

export default router;
