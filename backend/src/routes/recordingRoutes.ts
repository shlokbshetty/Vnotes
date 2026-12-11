/**
 * Recording Routes
 * Defines all recording, editing, media streaming, AI, and sharing endpoints.
 */

import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { z } from 'zod';
import {
  uploadRecording,
  getRecordings,
  getRecording,
  updateRecording,
  streamRecordingMedia,
  deleteRecording,
  addKeyMoment,
  removeKeyMoment,
  generateSummary,
  transcribeRecording,
  createShareLink,
  listShareLinks,
  revokeShareLink,
} from '../controllers/recordingController';
import { config } from '../config/env';
import { logger } from '../utils/logger';
import { getSafeMediaExtension } from '../utils/fileUtils';
import { authMiddleware } from '../middlewares/authMiddleware';
import { aiLimiter, uploadLimiter } from '../middlewares/rateLimiter';
import { validate } from '../middlewares/validate';

const router = express.Router();

const uploadsRoot = path.resolve(config.UPLOADS_DIR);
fs.mkdirSync(uploadsRoot, { recursive: true });

const recordingIdParamsSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, 'Recording id is required')
    .max(128, 'Recording id is too long')
    .refine((val) => !val.includes('..') && !val.includes('/') && !val.includes('\\'), {
      message: 'Invalid recording id',
    }),
});

const shareTokenParamsSchema = recordingIdParamsSchema.extend({
  token: z.string().trim().min(6).max(128),
});

const listQuerySchema = z.object({
  q: z.string().max(200, 'Search query too long').optional(),
  type: z.enum(['audio', 'video']).optional(),
  favorite: z.enum(['true', 'false']).optional(),
  archived: z.enum(['true', 'false']).optional(),
  folderId: z.string().max(128).optional(),
  tag: z.string().max(64).optional(),
  status: z.enum(['transcribed', 'pending']).optional(),
  sort: z.enum(['newest', 'oldest', 'duration', 'title']).optional(),
});

const patchRecordingBodySchema = z
  .object({
    originalName: z.string().trim().min(1).max(200).optional(),
    notes: z.string().max(50000).optional(),
    transcription: z.string().max(200000).optional(),
    tags: z.array(z.string().trim().min(1).max(32)).max(20).optional(),
    folderId: z.string().trim().min(1).max(128).nullable().optional(),
    isFavorite: z.boolean().optional(),
    isArchived: z.boolean().optional(),
    duration: z.number().min(0).max(86400).optional(),
  })
  .strict();

const shareBodySchema = z
  .object({
    expiresInHours: z.number().int().min(1).max(720).optional(),
  })
  .optional();

const keyMomentBodySchema = z.object({
  time: z.string().trim().min(1, 'Time is required').max(32, 'Time is too long'),
  label: z.string().trim().min(1, 'Label is required').max(200, 'Label is too long'),
});

const removeKeyMomentBodySchema = z.object({
  time: z.string().trim().min(1, 'Time is required').max(32, 'Time is too long'),
});

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsRoot);
  },
  filename: (_req, file, cb) => {
    const timestamp = Date.now();
    const randomStr = crypto.randomBytes(6).toString('hex');
    const safeExt = getSafeMediaExtension(file.originalname, file.mimetype);
    cb(null, `${timestamp}-${randomStr}${safeExt}`);
  },
});

const fileFilter = (
  _req: express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const allowedTypes = [...config.ALLOWED_AUDIO_TYPES, ...config.ALLOWED_VIDEO_TYPES];

  if (
    allowedTypes.includes(file.mimetype) ||
    file.mimetype.startsWith('audio/') ||
    file.mimetype.startsWith('video/')
  ) {
    cb(null, true);
  } else {
    logger.warn('Invalid file type attempted', { mimetype: file.mimetype });
    cb(new Error('Only audio and video files are allowed'));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: config.MAX_FILE_SIZE,
  },
});

// Routes
router.post('/upload', authMiddleware, uploadLimiter, upload.single('file'), uploadRecording);
router.get('/', authMiddleware, validate({ query: listQuerySchema }), getRecordings);
router.get(
  '/:id/media',
  authMiddleware,
  validate({ params: recordingIdParamsSchema }),
  streamRecordingMedia
);
router.get('/:id', authMiddleware, validate({ params: recordingIdParamsSchema }), getRecording);
router.patch(
  '/:id',
  authMiddleware,
  validate({ params: recordingIdParamsSchema, body: patchRecordingBodySchema }),
  updateRecording
);
router.delete(
  '/:id',
  authMiddleware,
  validate({ params: recordingIdParamsSchema }),
  deleteRecording
);

// AI & Annotation Features
router.post(
  '/:id/key-moments',
  authMiddleware,
  validate({ params: recordingIdParamsSchema, body: keyMomentBodySchema }),
  addKeyMoment
);
router.delete(
  '/:id/key-moments',
  authMiddleware,
  validate({ params: recordingIdParamsSchema, body: removeKeyMomentBodySchema }),
  removeKeyMoment
);
router.post(
  '/:id/summary',
  authMiddleware,
  aiLimiter,
  validate({ params: recordingIdParamsSchema }),
  generateSummary
);
router.post(
  '/:id/transcribe',
  authMiddleware,
  aiLimiter,
  validate({ params: recordingIdParamsSchema }),
  transcribeRecording
);

// Shareable Links
router.post(
  '/:id/share',
  authMiddleware,
  validate({ params: recordingIdParamsSchema, body: shareBodySchema }),
  createShareLink
);
router.get(
  '/:id/shares',
  authMiddleware,
  validate({ params: recordingIdParamsSchema }),
  listShareLinks
);
router.delete(
  '/:id/share/:token',
  authMiddleware,
  validate({ params: shareTokenParamsSchema }),
  revokeShareLink
);

export default router;
