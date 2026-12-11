/**
 * Public Share Link Routes
 * Exposes read-only recording views and media streaming for valid non-expired share tokens.
 */

import express, { Request, Response } from 'express';
import path from 'path';
import { z } from 'zod';
import { config } from '../config/env';
import { getDb } from '../db/database';
import { validate } from '../middlewares/validate';
import { recordingService, Recording } from '../services/recordingService';
import { createErrorResponse, createSuccessResponse } from '../utils/errorHandler';
import { getMimeType } from '../utils/fileUtils';
import { streamMediaFile } from '../utils/streamMedia';

const router = express.Router();
const UPLOADS_DIR = path.resolve(__dirname, '../../', config.UPLOADS_DIR);

const tokenParamsSchema = z.object({
  token: z.string().trim().min(6).max(128),
});

interface ShareRow {
  token: string;
  recording_id: string;
  expires_at: string | null;
  created_at: string;
}

function resolveSharedRecording(
  token: string,
  res: Response
): { share: ShareRow; recording: Recording } | null {
  const db = getDb();
  const share = db
    .prepare('SELECT token, recording_id, expires_at, created_at FROM share_links WHERE token = ?')
    .get(token) as ShareRow | undefined;

  if (!share) {
    res.status(404).json(createErrorResponse('Shared note not found', 'SHARE_NOT_FOUND'));
    return null;
  }

  if (share.expires_at && new Date(share.expires_at) <= new Date()) {
    res.status(404).json(createErrorResponse('This share link has expired', 'SHARE_EXPIRED'));
    return null;
  }

  const recording = recordingService.getRecordingById(share.recording_id);
  if (!recording) {
    res
      .status(404)
      .json(createErrorResponse('Shared recording is no longer available', 'NOT_FOUND'));
    return null;
  }

  return { share, recording };
}

router.get('/:token', validate({ params: tokenParamsSchema }), (req: Request, res: Response) => {
  const token = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
  const resolved = resolveSharedRecording(token, res);
  if (!resolved) return;

  const { share, recording } = resolved;
  return res.json(
    createSuccessResponse({
      id: recording.id,
      originalName: recording.originalName,
      duration: recording.duration,
      type: recording.type,
      isVideo: recording.isVideo,
      notes: recording.notes ?? '',
      transcription: recording.transcription ?? '',
      summary: recording.summary ?? '',
      keyPoints: recording.keyPoints ?? [],
      actionItems: recording.actionItems ?? [],
      keyMoments: recording.keyMoments ?? [],
      tags: recording.tags ?? [],
      createdAt: recording.createdAt,
      expiresAt: share.expires_at,
    })
  );
});

router.get(
  '/:token/media',
  validate({ params: tokenParamsSchema }),
  (req: Request, res: Response) => {
    const token = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
    const resolved = resolveSharedRecording(token, res);
    if (!resolved) return;

    const { recording } = resolved;
    const safeFilename = path.basename(recording.filename);
    const filePath = path.join(UPLOADS_DIR, safeFilename);
    const contentType = recording.type || getMimeType(safeFilename);
    streamMediaFile(req, res, filePath, contentType);
  }
);

export default router;
