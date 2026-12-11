/**
 * User Routes
 * Handles persisted user profile, preferences, usage metering, data export, and account deletion.
 */

import express, { Request, Response } from 'express';
import path from 'path';
import { z } from 'zod';
import { config, isProduction } from '../config/env';
import { getDb } from '../db/database';
import { authMiddleware } from '../middlewares/authMiddleware';
import { validate } from '../middlewares/validate';
import { createErrorResponse, validateSessionToken } from '../services/authService';
import { recordingService } from '../services/recordingService';
import {
  PLAN_LIMITS,
  PlanTier,
  deleteUserAccount,
  getUserById,
  updateUserProfile,
} from '../services/userService';
import { categorizeDatabaseError } from '../utils/errorHandler';
import { logger } from '../utils/logger';
import { revokeSession } from '../utils/sessionStore';

const router = express.Router();
const UPLOADS_DIR = path.resolve(__dirname, '../../', config.UPLOADS_DIR);

const preferencesSchema = z
  .object({
    theme: z.enum(['light', 'dark', 'system']).optional(),
    defaultLanguage: z.string().trim().min(2).max(12).optional(),
    autoTranscribe: z.boolean().optional(),
    defaultPlaybackSpeed: z.number().min(0.5).max(2.0).optional(),
  })
  .strict();

const updateProfileBodySchema = z.object({
  name: z.string().trim().min(1, 'Name cannot be empty').max(80).optional(),
  profile_picture_url: z.string().url('Must be a valid URL').max(512).nullable().optional(),
  onboarding_completed: z.boolean().optional(),
  preferences: preferencesSchema.optional(),
});

function buildUsagePayload(plan: PlanTier, userId: string) {
  const limits = PLAN_LIMITS[plan];
  const usage = recordingService.getUserUsageStats(userId);
  return {
    plan,
    limits,
    usage,
    percentUsed: {
      recordings: limits.maxRecordings
        ? Math.min(100, Math.round((usage.recordingCount / limits.maxRecordings) * 100))
        : 0,
      storage: limits.maxStorageBytes
        ? Math.min(100, Math.round((usage.storageBytes / limits.maxStorageBytes) * 100))
        : 0,
      transcriptionMinutes: limits.maxMonthlyMinutes
        ? Math.min(
            100,
            Math.round((usage.monthlyTranscriptionMinutes / limits.maxMonthlyMinutes) * 100)
          )
        : 0,
    },
  };
}

/**
 * GET /api/user/profile
 * Returns the authenticated user's profile data.
 */
router.get('/profile', authMiddleware, async (req: Request, res: Response) => {
  try {
    const userId = req.userId;
    const email = req.email;

    if (!userId || !email) {
      logger.error('User context missing after authMiddleware', { userId, email });
      return res
        .status(401)
        .json(createErrorResponse('Authentication context is missing', 'MISSING_AUTH_CONTEXT'));
    }

    const persisted = getUserById(userId);
    const userProfile = persisted ?? {
      user_id: userId,
      email,
      name: null as string | null,
      profile_picture_url: null as string | null,
      plan: 'free' as PlanTier,
      onboarding_completed: false,
      preferences: {},
      account_created_timestamp: null as string | null,
      last_login_timestamp: null as string | null,
    };

    return res.status(200).json({
      success: true,
      user: userProfile,
    });
  } catch (error) {
    const errorInfo = categorizeDatabaseError(error);
    const errorMessage = error instanceof Error ? error.message : String(error);

    logger.error('Failed to retrieve user profile', {
      userId: req.userId,
      statusCode: errorInfo.statusCode,
      code: errorInfo.code,
      internalMessage: errorMessage,
    });

    return res
      .status(errorInfo.statusCode)
      .json(createErrorResponse(errorInfo.message, errorInfo.code));
  }
});

/**
 * PATCH /api/user/profile
 * Updates profile name, avatar, onboarding completion, or workspace preferences.
 */
router.patch(
  '/profile',
  authMiddleware,
  validate({ body: updateProfileBodySchema }),
  (req: Request, res: Response) => {
    try {
      const userId = req.userId;
      const email = req.email;

      if (!userId || !email) {
        return res
          .status(401)
          .json(createErrorResponse('Authentication context is missing', 'MISSING_AUTH_CONTEXT'));
      }

      const patch = req.body as z.infer<typeof updateProfileBodySchema>;
      const updated = updateUserProfile(userId, email, patch);

      return res.status(200).json({
        success: true,
        user: updated,
      });
    } catch (error) {
      logger.error('Failed to update user profile', {
        userId: req.userId,
        internalMessage: error instanceof Error ? error.message : String(error),
      });
      return res
        .status(500)
        .json(createErrorResponse('Failed to update user profile', 'PROFILE_UPDATE_ERROR'));
    }
  }
);

/**
 * GET /api/user/usage
 * Returns plan tier limits and current usage counts for the authenticated user.
 */
router.get('/usage', authMiddleware, (req: Request, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res
        .status(401)
        .json(createErrorResponse('Authentication context is missing', 'MISSING_AUTH_CONTEXT'));
    }

    const user = getUserById(userId);
    const plan: PlanTier = user?.plan ?? 'free';

    return res.status(200).json({
      success: true,
      data: buildUsagePayload(plan, userId),
    });
  } catch (error) {
    logger.error('Failed to retrieve user usage', {
      userId: req.userId,
      internalMessage: error instanceof Error ? error.message : String(error),
    });
    return res
      .status(500)
      .json(createErrorResponse('Failed to retrieve usage stats', 'USAGE_ERROR'));
  }
});

/**
 * GET /api/user/export
 * Downloads a JSON archive of the authenticated user's profile, folders, and recordings.
 */
router.get('/export', authMiddleware, (req: Request, res: Response) => {
  try {
    const userId = req.userId;
    const email = req.email;
    if (!userId || !email) {
      return res
        .status(401)
        .json(createErrorResponse('Authentication context is missing', 'MISSING_AUTH_CONTEXT'));
    }

    const db = getDb();
    const profile = getUserById(userId) ?? { user_id: userId, email };
    const folders = db.prepare('SELECT * FROM folders WHERE user_id = ?').all(userId);
    const recordings = recordingService.queryRecordings({ userId });

    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      folders,
      recordings,
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="vnotes-data-export.json"');
    return res.status(200).send(JSON.stringify(payload, null, 2));
  } catch (error) {
    logger.error('Failed to export user data', {
      userId: req.userId,
      internalMessage: error instanceof Error ? error.message : String(error),
    });
    return res.status(500).json(createErrorResponse('Failed to export data', 'EXPORT_ERROR'));
  }
});

/**
 * DELETE /api/user/account
 * Permanently deletes all user recordings, files, folders, share links, and account record.
 */
router.delete('/account', authMiddleware, (req: Request, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res
        .status(401)
        .json(createErrorResponse('Authentication context is missing', 'MISSING_AUTH_CONTEXT'));
    }

    recordingService.deleteUserRecordings(userId, UPLOADS_DIR);
    deleteUserAccount(userId);

    if (req.sessionToken) {
      try {
        const payload = validateSessionToken(req.sessionToken);
        revokeSession(req.sessionToken, userId, new Date(payload.exp * 1000).toISOString());
      } catch {
        // Ignore if token metadata unavailable
      }
    }

    res.clearCookie('vnotes_session', {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
    });

    logger.info('Deleted user account and associated data', { userId });
    return res.status(200).json({
      success: true,
      message: 'Your account and all associated data have been deleted.',
    });
  } catch (error) {
    logger.error('Failed to delete user account', {
      userId: req.userId,
      internalMessage: error instanceof Error ? error.message : String(error),
    });
    return res.status(500).json(createErrorResponse('Failed to delete account', 'DELETE_ERROR'));
  }
});

export default router;
