/**
 * Recording Controller
 * Handles HTTP request/response for recording endpoints
 *
 * Error Handling:
 * - 400: Bad request (missing file, invalid input)
 * - 403: Forbidden (ownership verification failed)
 * - 404: Not found (recording doesn't exist)
 * - 500: Server errors (database failures, processing errors) - generic messages without internal details
 *
 * Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6
 */

import { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { recordingService, Recording } from '../services/recordingService';
import { summaryService } from '../services/summaryService';
import { transcriptionService } from '../services/transcriptionService';
import { logger } from '../utils/logger';
import { createErrorResponse, createSuccessResponse } from '../utils/errorHandler';
import { getMimeType, hasValidMediaSignature } from '../utils/fileUtils';
import { config } from '../config/env';

const UPLOADS_DIR = path.resolve(__dirname, '../../', config.UPLOADS_DIR);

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

function getParamId(req: Request): string {
  const raw = req.params.id;
  return Array.isArray(raw) ? raw[0] : raw;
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

export const uploadRecording = (req: Request, res: Response) => {
  try {
    if (!req.file) {
      logger.warn('Upload attempted without file');
      return res.status(400).json(createErrorResponse('No file uploaded', 'NO_FILE'));
    }

    const userId = requireUserId(req, res);
    if (!userId) return;

    if (!hasValidMediaSignature(req.file.path)) {
      logger.warn('Rejected upload with invalid media file signature', {
        filename: req.file.filename,
        mimetype: req.file.mimetype,
        userId,
      });
      try {
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
      } catch {
        // Ignore cleanup errors on rejected file
      }
      return res
        .status(400)
        .json(
          createErrorResponse(
            'Uploaded file content does not match a supported audio or video format',
            'INVALID_MEDIA_SIGNATURE'
          )
        );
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

    const searchQuery = typeof req.query.q === 'string' ? req.query.q : undefined;
    logger.info('Fetching recordings', { searchQuery, userId });

    const recordings = recordingService.getAllRecordings(searchQuery, userId);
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

    const id = getParamId(req);
    logger.info('Fetching recording', { id, userId });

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
        recordingId: getParamId(req),
        userId: req.userId,
      }
    );
  }
};

export const streamRecordingMedia = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParamId(req);
    const recording = findAuthorizedRecording(id, userId, res);
    if (!recording) return;

    const safeFilename = path.basename(recording.filename);
    const filePath = path.join(UPLOADS_DIR, safeFilename);
    if (!fs.existsSync(filePath)) {
      logger.warn('Recording media file missing on disk', { id, safeFilename, userId });
      return res
        .status(404)
        .json(createErrorResponse('Recording media not found', 'MEDIA_NOT_FOUND'));
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const contentType = recording.type || getMimeType(safeFilename);
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=3600');

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) {
        res.setHeader('Content-Range', `bytes */${fileSize}`);
        return res.status(416).json(createErrorResponse('Invalid Range header', 'INVALID_RANGE'));
      }

      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1;

      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
        res.setHeader('Content-Range', `bytes */${fileSize}`);
        return res
          .status(416)
          .json(createErrorResponse('Requested range not satisfiable', 'INVALID_RANGE'));
      }

      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', String(end - start + 1));
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.status(200);
    res.setHeader('Content-Length', String(fileSize));
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to stream recording media',
      'Failed to stream media',
      'STREAM_ERROR',
      error,
      {
        recordingId: getParamId(req),
        userId: req.userId,
      }
    );
  }
};

export const deleteRecording = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParamId(req);
    logger.info('Deleting recording', { id, userId });

    const recording = findAuthorizedRecording(id, userId, res);
    if (!recording) return;

    const deleted = recordingService.deleteRecording(id, UPLOADS_DIR);
    if (!deleted) {
      logger.warn('Recording deletion failed', { id, userId });
      return res
        .status(500)
        .json(createErrorResponse('Failed to delete recording', 'DELETE_ERROR'));
    }

    logger.info('Recording deleted successfully', { id, userId });
    return res.json(createSuccessResponse({ message: 'Recording deleted successfully' }));
  } catch (error) {
    return handleControllerError(
      res,
      'Recording deletion error',
      'Failed to delete recording',
      'DELETE_ERROR',
      error,
      {
        recordingId: getParamId(req),
        userId: req.userId,
      }
    );
  }
};

export const addKeyMoment = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParamId(req);
    const { time, label } = req.body;

    if (!time || !label) {
      return res.status(400).json(createErrorResponse('Time and label required', 'INVALID_INPUT'));
    }

    const existing = findAuthorizedRecording(id, userId, res);
    if (!existing) return;

    logger.info('Adding key moment', { id, time, userId });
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
        recordingId: getParamId(req),
        userId: req.userId,
      }
    );
  }
};

export const removeKeyMoment = (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParamId(req);
    const { time } = req.body;

    if (!time) {
      return res.status(400).json(createErrorResponse('Time required', 'INVALID_INPUT'));
    }

    const existing = findAuthorizedRecording(id, userId, res);
    if (!existing) return;

    logger.info('Removing key moment', { id, time, userId });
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
        recordingId: getParamId(req),
        userId: req.userId,
      }
    );
  }
};

export const generateSummary = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParamId(req);
    logger.info('Generating summary', { id, userId });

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

    logger.info('Summary generated successfully', { id, userId });
    return res.json(createSuccessResponse(updated));
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to generate summary',
      'Failed to generate summary',
      'ERROR',
      error,
      {
        recordingId: getParamId(req),
        userId: req.userId,
      }
    );
  }
};

export const transcribeRecording = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const id = getParamId(req);
    logger.info('Transcribing recording', { id, userId });

    const recording = findAuthorizedRecording(id, userId, res);
    if (!recording) return;

    const filePath = path.join(UPLOADS_DIR, recording.filename);
    const transcriptionResult = await transcriptionService.transcribeAudio(filePath);
    const updated = recordingService.updateRecordingTranscription(id, transcriptionResult.text);

    logger.info('Recording transcribed successfully', { id, userId });
    return res.json(createSuccessResponse(updated));
  } catch (error) {
    return handleControllerError(
      res,
      'Failed to transcribe recording',
      'Failed to transcribe recording',
      'ERROR',
      error,
      {
        recordingId: getParamId(req),
        userId: req.userId,
      }
    );
  }
};
