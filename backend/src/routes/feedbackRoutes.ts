/**
 * Feedback & Bug Report Routes
 * Persists user-submitted feedback and bug reports to SQLite.
 */

import crypto from 'crypto';
import express, { Request, Response } from 'express';
import { z } from 'zod';
import { getDb } from '../db/database';
import { optionalAuthMiddleware } from '../middlewares/authMiddleware';
import { validate } from '../middlewares/validate';
import { createSuccessResponse } from '../utils/errorHandler';
import { logger } from '../utils/logger';

const router = express.Router();

const feedbackBodySchema = z.object({
  category: z.enum(['bug', 'feature', 'general']).default('general'),
  message: z
    .string()
    .trim()
    .min(5, 'Please share at least a few words of feedback')
    .max(2000, 'Feedback message is too long'),
  pageUrl: z.string().trim().max(300).optional(),
});

router.post(
  '/',
  optionalAuthMiddleware,
  validate({ body: feedbackBodySchema }),
  (req: Request, res: Response) => {
    const { category, message, pageUrl } = req.body as z.infer<typeof feedbackBodySchema>;
    const id = `fb_${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();

    const db = getDb();
    db.prepare(
      'INSERT INTO feedback (id, user_id, category, message, page_url, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, req.userId ?? null, category, message, pageUrl ?? null, createdAt);

    logger.info('Feedback submitted', { id, category, userId: req.userId ?? 'anonymous' });
    return res.status(201).json(
      createSuccessResponse({
        id,
        category,
        message,
        createdAt,
      })
    );
  }
);

export default router;
