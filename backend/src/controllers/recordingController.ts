/**
 * Recording Controller
 * Handles HTTP request/response for recording, media streaming, quotas, and share endpoints.
 */

import crypto from 'crypto';
import { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { config } from '../config/env';
import { getDb } from '../db/database';
import {
  recordingService,
  Recording,
  RecordingPatchInput,
  RecordingQueryOptions,
} from '../services/recordingService';
import { summaryService } from '../services/summaryService';
import { transcriptionService } from '../services/transcriptionService';
import { PLAN_LIMITS, PlanTier, getUserById } from '../services/userService';
import { createErrorResponse, createSuccessResponse } from '../utils/errorHandler';
import { getMimeType, hasValidMediaSignature } from '../utils/fileUtils';
import { logger } from '../utils/logger';
import { streamMediaFile } from '../utils/streamMedia';

const UPLOADS_DIR = path.resolve(__dirname, '../../', config.UPLOADS_DIR);

function getParam(req: Request, key: string): string {
  const raw = req.params[key];
  return Array.isArray(raw) ? raw[0] : raw;
}

function requireUserId(req: Request, res: Response): string | null {
  if (!req.userId) {
    logger.error('UserId missing from authenticated request');
    res
      .status(401)
      .json(createErrorResponse('Authentication context missing', 'MISSING_AUTH_CONTEXT'));
    return null;
  }
  return req.userId;
}

function findAuthorizedRecording(id: string, userId: string, res: Response): Recording | null {
  const recording = recordingService.getRecordingById(id);
  if (!recording) {
    logger.warn('Recording not found', { id, userId });
    res.status(404).json(createErrorResponse('Recording not found', 'NOT_FOUND'));
    return null;
  }

  if (recording.user_id && recording.user_id !== userId) {
    logger.warn('Ownership verification failed for recording access', {
      recordingId: id,
      recordingUserId: recording.user_id,
      requestingUserId: userId,
    });
    res.status(403).json(createErrorResponse('Recording belongs to different user', 'FORBIDDEN'));
    return null;
  }

  return recording;
}

function handleControllerError(
  res: Response,
  logContext: string,
  userMessage: string,
  code: string,
  error: unknown,
  meta: Record<string, unknown> = {}
): void {
  const internalMessage = error instanceof Error ? error.message : String(error);
  logger.error(logContext, { ...meta, internalMessage });
  res.status(500).json(createErrorResponse(userMessage, code));
}

function safelyUnlink(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore cleanup errors on rejected file
  }
}

export const uploadRecording = (req: Request, res: Response) => {
  try {
    if (!req.file) {
      logger.warn('Upload attempted without file');
      return res.status(400).json(createErrorResponse('No file uploaded', 'NO_FILE'));
    }

    const userId = requireUserId(req, res);
    if (!userId) {
      safelyUnlink(req.file.path);
      return;
    }

    if (!hasValidMediaSignature(req.file.path)) {
      logger.warn('Rejected upload with invalid media file signature', {
        filename: req.file.filename,
        mimetype: req.file.mimetype,
        userId,
      });
      safelyUnlink(req.file.path);
      return res
        .status(400)
        .json(
          createErrorResponse(
            'Uploaded file content does not match a supported audio or video format',
            'INVALID_MEDIA_SIGNATURE'
          )
        );
    }

    // Check plan recording count & storage quota limits
    const plan: PlanTier = getUserById(userId)?.plan ?? 'free';
    const limits = PLAN_LIMITS[plan];
    const usage = recordingService.getUserUsageStats(userId);

    if (
      (limits.maxRecordings !== null && usage.recordingCount >= limits.maxRecordings) ||
      (limits.maxStorageBytes !== null &&
        usage.storageBytes + req.file.size > limits.maxStorageBytes)
    ) {
      safelyUnlink(req.file.path);
      return res.status(402).json({
        success: false,
        message: 'Plan limit reached. Upgrade your plan or remove older recordings to upload more.',
        code: 'PLAN_LIMIT_EXCEEDED',
        data: { plan, limits, usage },
      });
    }

    logger.info('Recording upload started', {
      filename: req.file.filename,
      size: req.file.size,
      userId,
    });

    const recording = recordingService.createRecording(
      req.file.filename,
      req.file.originalname,
      req.file.size,
      req.file.mimetype,
      userId
    );

    const savedRecording = recordingService.addRecording(recording);
    logger.info('Recording uploaded successfully', { id: savedRecording.id, userId });

    return res.status(201).json(createSuccessResponse(savedRecording));
  } catch (error) {
    return handleControllerError(
      res,
      'Recording upload error',
      'Failed to upload recording',
      'UPLOAD_ERROR',
      error,
      {
        userId: req.userId,
      }
    );
  }
};

export const getRecordings = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const options: RecordingQueryOptions = {
      userId,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      type: req.query.type === 'audio' || req.query.type === 'video' ? req.query.type : undefined,
      favorite:
        req.query.favorite === 'true' ? true : req.query.favorite === 'false' ? false : undefined,
      archived:
        req.query.archived === 'true' ? true : req.query.archived === 'false' ? false : undefined,
      folderId: typeof req.query.folderId === 'string' ? req.query.folderId : undefined,
      tag: typeof req.query.tag === 'string' ? req.query.tag : undefined,
      status:
        req.query.status === 'transcribed' || req.query.status === 'pending'
          ? req.query.status
          : undefined,
      sort:
        req.query.sort === 'newest' ||
        req.query.sort === 'oldest' ||
        req.query.sort === 'duration' ||
        req.query.sort === 'title'
          ? req.query.sort
          : 'newest',
    };

    const recordings = recordingService.queryRecordings(options);
    return res.json(createSuccessResponse(recordings));
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to query recordings',
      'Failed to fetch recordings',
      'FETCH_ERROR',
      error,
      {
        userId: req.userId,
      }
    );
  }
};

export const getRecording = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParam(req, 'id');
    const recording = findAuthorizedRecording(id, userId, res);
    if (!recording) return;

    return res.json(createSuccessResponse(recording));
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to query recording',
      'Failed to fetch recording',
      'FETCH_ERROR',
      error,
      {
        recordingId: getParam(req, 'id'),
        userId: req.userId,
      }
    );
  }
};

export const updateRecording = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParam(req, 'id');
    const existing = findAuthorizedRecording(id, userId, res);
    if (!existing) return;

    const patch = req.body as RecordingPatchInput;
    const updated = recordingService.updateRecordingDetails(id, patch);

    if (!updated) {
      return res.status(404).json(createErrorResponse('Recording not found', 'NOT_FOUND'));
    }

    return res.json(createSuccessResponse(updated));
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to update recording',
      'Failed to update recording',
      'UPDATE_ERROR',
      error,
      { recordingId: getParam(req, 'id'), userId: req.userId }
    );
  }
};

export const streamRecordingMedia = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParam(req, 'id');
    const recording = findAuthorizedRecording(id, userId, res);
    if (!recording) return;

    const safeFilename = path.basename(recording.filename);
    const filePath = path.join(UPLOADS_DIR, safeFilename);
    const contentType = recording.type || getMimeType(safeFilename);
    streamMediaFile(req, res, filePath, contentType);
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to stream recording media',
      'Failed to stream media',
      'STREAM_ERROR',
      error,
      {
        recordingId: getParam(req, 'id'),
        userId: req.userId,
      }
    );
  }
};

export const deleteRecording = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParam(req, 'id');
    const recording = findAuthorizedRecording(id, userId, res);
    if (!recording) return;

    const deleted = recordingService.deleteRecording(id, UPLOADS_DIR);
    if (!deleted) {
      return res
        .status(500)
        .json(createErrorResponse('Failed to delete recording', 'DELETE_ERROR'));
    }

    return res.json(createSuccessResponse({ message: 'Recording deleted successfully' }));
  } catch (error) {
    return handleControllerError(
      res,
      'Recording deletion error',
      'Failed to delete recording',
      'DELETE_ERROR',
      error,
      {
        recordingId: getParam(req, 'id'),
        userId: req.userId,
      }
    );
  }
};

export const addKeyMoment = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParam(req, 'id');
    const { time, label } = req.body;

    if (!time || !label) {
      return res.status(400).json(createErrorResponse('Time and label required', 'INVALID_INPUT'));
    }

    const existing = findAuthorizedRecording(id, userId, res);
    if (!existing) return;

    const updated = recordingService.addKeyMoment(id, time, label);
    if (!updated) {
      return res.status(404).json(createErrorResponse('Recording not found', 'NOT_FOUND'));
    }

    return res.json(createSuccessResponse(updated));
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to add key moment',
      'Failed to add key moment',
      'ERROR',
      error,
      {
        recordingId: getParam(req, 'id'),
        userId: req.userId,
      }
    );
  }
};

export const removeKeyMoment = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParam(req, 'id');
    const { time } = req.body;

    if (!time) {
      return res.status(400).json(createErrorResponse('Time required', 'INVALID_INPUT'));
    }

    const existing = findAuthorizedRecording(id, userId, res);
    if (!existing) return;

    const updated = recordingService.removeKeyMoment(id, time);
    if (!updated) {
      return res.status(404).json(createErrorResponse('Recording not found', 'NOT_FOUND'));
    }

    return res.json(createSuccessResponse(updated));
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to remove key moment',
      'Failed to remove key moment',
      'ERROR',
      error,
      {
        recordingId: getParam(req, 'id'),
        userId: req.userId,
      }
    );
  }
};

export const generateSummary = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParam(req, 'id');
    const recording = findAuthorizedRecording(id, userId, res);
    if (!recording) return;

    if (!recording.transcription) {
      return res
        .status(400)
        .json(createErrorResponse('No transcription available', 'NO_TRANSCRIPTION'));
    }

    const summaryResult = await summaryService.generateSummary(recording.transcription);
    const updated = recordingService.updateRecordingSummary(
      id,
      summaryResult.summary,
      summaryResult.keyPoints,
      summaryResult.actionItems
    );

    return res.json(createSuccessResponse(updated));
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to generate summary',
      'Failed to generate summary',
      'ERROR',
      error,
      {
        recordingId: getParam(req, 'id'),
        userId: req.userId,
      }
    );
  }
};

export const transcribeRecording = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParam(req, 'id');
    const recording = findAuthorizedRecording(id, userId, res);
    if (!recording) return;

    const plan: PlanTier = getUserById(userId)?.plan ?? 'free';
    const limits = PLAN_LIMITS[plan];
    const usage = recordingService.getUserUsageStats(userId);
    if (
      limits.maxMonthlyMinutes !== null &&
      usage.monthlyTranscriptionMinutes >= limits.maxMonthlyMinutes
    ) {
      return res.status(402).json({
        success: false,
        message: 'Monthly transcription limit reached. Upgrade to Pro for unlimited transcription.',
        code: 'PLAN_LIMIT_EXCEEDED',
        data: { plan, limits, usage },
      });
    }

    const filePath = path.join(UPLOADS_DIR, recording.filename);
    const transcriptionResult = await transcriptionService.transcribeAudio(filePath);
    const updated = recordingService.updateRecordingTranscription(id, transcriptionResult.text);

    return res.json(createSuccessResponse(updated));
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to transcribe recording',
      'Failed to transcribe recording',
      'ERROR',
      error,
      {
        recordingId: getParam(req, 'id'),
        userId: req.userId,
      }
    );
  }
};

export const createShareLink = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParam(req, 'id');
    const recording = findAuthorizedRecording(id, userId, res);
    if (!recording) return;

    const expiresInHours =
      typeof req.body?.expiresInHours === 'number' ? req.body.expiresInHours : undefined;
    const token = crypto.randomBytes(18).toString('base64url');
    const now = new Date().toISOString();
    const expiresAt = expiresInHours
      ? new Date(Date.now() + expiresInHours * 3600 * 1000).toISOString()
      : null;

    const db = getDb();
    db.prepare(
      `INSERT INTO share_links (token, recording_id, user_id, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(token, id, userId, expiresAt, now);

    return res.status(201).json(
      createSuccessResponse({
        token,
        sharePath: `/share/${token}`,
        expiresAt,
        createdAt: now,
      })
    );
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to create share link',
      'Failed to create share link',
      'SHARE_ERROR',
      error,
      {
        recordingId: getParam(req, 'id'),
        userId: req.userId,
      }
    );
  }
};

export const listShareLinks = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParam(req, 'id');
    const recording = findAuthorizedRecording(id, userId, res);
    if (!recording) return;

    const db = getDb();
    const rows = db
      .prepare(
        `SELECT token, recording_id, expires_at, created_at
         FROM share_links WHERE recording_id = ? AND user_id = ?
         ORDER BY created_at DESC`
      )
      .all(id, userId) as Array<{
      token: string;
      recording_id: string;
      expires_at: string | null;
      created_at: string;
    }>;

    return res.json(
      createSuccessResponse(
        rows.map((row) => ({
          token: row.token,
          sharePath: `/share/${row.token}`,
          expiresAt: row.expires_at,
          createdAt: row.created_at,
        }))
      )
    );
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to list share links',
      'Failed to fetch share links',
      'SHARE_ERROR',
      error,
      {
        recordingId: getParam(req, 'id'),
        userId: req.userId,
      }
    );
  }
};

export const revokeShareLink = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParam(req, 'id');
    const token = getParam(req, 'token');
    const recording = findAuthorizedRecording(id, userId, res);
    if (!recording) return;

    const db = getDb();
    const result = db
      .prepare('DELETE FROM share_links WHERE token = ? AND recording_id = ? AND user_id = ?')
      .run(token, id, userId);

    if (Number(result.changes) === 0) {
      return res.status(404).json(createErrorResponse('Share link not found', 'NOT_FOUND'));
    }

    return res.json(createSuccessResponse({ message: 'Share link revoked' }));
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to revoke share link',
      'Failed to revoke share link',
      'SHARE_ERROR',
      error,
      {
        recordingId: getParam(req, 'id'),
        userId: req.userId,
      }
    );
  }
};
