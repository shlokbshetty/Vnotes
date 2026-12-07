/**
 * Recording Service
 * Business logic for recording operations including AI features
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';
import { isVideoFile } from '../utils/fileUtils';

const RECORDINGS_FILE = path.join(__dirname, '../data/recordings.json');

export interface KeyMoment {
  time: string;
  label: string;
}

export interface Recording {
  id: string;
  filename: string;
  originalName: string;
  duration: number;
  size: number;
  type: string;
  isVideo: boolean;
  user_id?: string;
  transcription?: string;
  summary?: string;
  keyPoints?: string[];
  actionItems?: string[];
  keyMoments?: KeyMoment[];
  createdAt: string;
}

function cloneRecording(rec: Recording): Recording {
  return {
    ...rec,
    ...(rec.keyPoints ? { keyPoints: [...rec.keyPoints] } : {}),
    ...(rec.actionItems ? { actionItems: [...rec.actionItems] } : {}),
    ...(rec.keyMoments ? { keyMoments: rec.keyMoments.map((km) => ({ ...km })) } : {}),
  };
}

export class RecordingService {
  private cache: Recording[] | null = null;
  private indexById: Map<string, Recording> = new Map();
  private lastMtimeMs = -1;
  private lastSize = -1;

  constructor(private readonly recordingsFile: string = RECORDINGS_FILE) { }

  invalidateCache(): void {
    this.cache = null;
    this.indexById.clear();
    this.lastMtimeMs = -1;
    this.lastSize = -1;
  }

  private rebuildIndex(recordings: Recording[]): void {
    this.indexById.clear();
    for (const recording of recordings) {
      this.indexById.set(recording.id, recording);
    }
  }

  private parseFileContents(): Recording[] {
    const raw = fs.readFileSync(this.recordingsFile, 'utf8').trim();
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as Recording[]) : [];
  }

  private ensureCacheFresh(): Recording[] {
    if (!fs.existsSync(this.recordingsFile)) {
      this.invalidateCache();
      this.cache = [];
      return this.cache;
    }

    if (typeof fs.statSync === 'function') {
      const stats = fs.statSync(this.recordingsFile);
      if (
        this.cache !== null &&
        stats.mtimeMs === this.lastMtimeMs &&
        stats.size === this.lastSize
      ) {
        return this.cache;
      }

      this.cache = this.parseFileContents();
      this.rebuildIndex(this.cache);
      this.lastMtimeMs = stats.mtimeMs;
      this.lastSize = stats.size;
      return this.cache;
    }

    this.cache = this.parseFileContents();
    this.rebuildIndex(this.cache);
    return this.cache;
  }

  private readRecordings(): Recording[] {
    try {
      return this.ensureCacheFresh().map(cloneRecording);
    } catch (error) {
      logger.error('Failed to read recordings', error);
      this.invalidateCache();
      return [];
    }
  }

  private writeRecordings(recordings: Recording[]): void {
    try {
      const dataDir = path.dirname(this.recordingsFile);
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }

      const snapshot = recordings.map(cloneRecording);
      fs.writeFileSync(this.recordingsFile, JSON.stringify(snapshot, null, 2));
      this.cache = snapshot;
      this.rebuildIndex(this.cache);

      if (typeof fs.statSync === 'function') {
        const stats = fs.statSync(this.recordingsFile);
        this.lastMtimeMs = stats.mtimeMs;
        this.lastSize = stats.size;
      }
    } catch (error) {
      logger.error('Failed to write recordings', error);
      this.invalidateCache();
      throw error;
    }
  }

  private updateRecording(
    id: string,
    updater: (existing: Recording) => Recording | null,
    actionLabel: string
  ): Recording | null {
    try {
      const recordings = this.readRecordings();
      const index = recordings.findIndex((r) => r.id === id);

      if (index === -1) {
        logger.warn(`Recording not found for ${actionLabel}`, { id });
        return null;
      }

      const updated = updater(recordings[index]);
      if (!updated) {
        return null;
      }

      recordings[index] = updated;
      this.writeRecordings(recordings);
      logger.info(`Recording ${actionLabel} updated`, { id });
      return cloneRecording(updated);
    } catch (error) {
      logger.error(`Failed to update recording ${actionLabel}`, { id, error });
      throw error;
    }
  }

  createRecording(
    filename: string,
    originalName: string,
    size: number,
    mimeType: string,
    userId?: string
  ): Recording {
    const recording: Recording = {
      id: crypto.randomUUID(),
      filename,
      originalName,
      duration: 0,
      size,
      type: mimeType,
      isVideo: isVideoFile(mimeType),
      user_id: userId,
      createdAt: new Date().toISOString(),
    };

    logger.info('Recording created', { id: recording.id, filename, userId });
    return recording;
  }

  addRecording(recording: Recording): Recording {
    try {
      const recordings = this.readRecordings();
      const stored = cloneRecording(recording);
      recordings.push(stored);
      this.writeRecordings(recordings);
      logger.info('Recording added to metadata', { id: stored.id });
      return cloneRecording(stored);
    } catch (error) {
      logger.error('Failed to add recording', error);
      throw error;
    }
  }

  getAllRecordings(searchQuery?: string, userId?: string): Recording[] {
    try {
      let recordings = this.readRecordings();

      if (userId) {
        recordings = recordings.filter((r) => r.user_id === userId);
      }

      const trimmedQuery = searchQuery?.trim();
      if (trimmedQuery) {
        const query = trimmedQuery.toLowerCase();
        recordings = recordings.filter(
          (r) =>
            r.originalName.toLowerCase().includes(query) ||
            r.transcription?.toLowerCase().includes(query) ||
            r.summary?.toLowerCase().includes(query)
        );
      }

      return recordings;
    } catch (error) {
      logger.error('Failed to get all recordings', error);
      return [];
    }
  }

  getRecordingById(id: string): Recording | null {
    try {
      this.ensureCacheFresh();
      const found = this.indexById.get(id);
      return found ? cloneRecording(found) : null;
    } catch (error) {
      logger.error('Failed to get recording by id', { id, error });
      return null;
    }
  }

  deleteRecording(id: string, uploadsDir: string): boolean {
    try {
      const recordings = this.readRecordings();
      const recordingIndex = recordings.findIndex((r) => r.id === id);

      if (recordingIndex === -1) {
        logger.warn('Recording not found for deletion', { id });
        return false;
      }

      const safeFilename = path.basename(recordings[recordingIndex].filename);
      const filePath = path.join(uploadsDir, safeFilename);

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        logger.info('Recording file deleted', { filename: safeFilename });
      }

      recordings.splice(recordingIndex, 1);
      this.writeRecordings(recordings);
      logger.info('Recording deleted from metadata', { id });

      return true;
    } catch (error) {
      logger.error('Failed to delete recording', { id, error });
      throw error;
    }
  }

  updateRecordingTranscription(id: string, transcription: string): Recording | null {
    return this.updateRecording(
      id,
      (existing) => ({ ...existing, transcription }),
      'transcription'
    );
  }

  updateRecordingSummary(
    id: string,
    summary: string,
    keyPoints: string[] = [],
    actionItems: string[] = []
  ): Recording | null {
    return this.updateRecording(
      id,
      (existing) => ({ ...existing, summary, keyPoints, actionItems }),
      'summary'
    );
  }

  addKeyMoment(id: string, time: string, label: string): Recording | null {
    return this.updateRecording(
      id,
      (existing) => ({
        ...existing,
        keyMoments: [...(existing.keyMoments ?? []), { time, label }],
      }),
      'key moment'
    );
  }

  removeKeyMoment(id: string, time: string): Recording | null {
    return this.updateRecording(
      id,
      (existing) => {
        if (!existing.keyMoments) {
          return null;
        }
        return {
          ...existing,
          keyMoments: existing.keyMoments.filter((km) => km.time !== time),
        };
      },
      'key moment removal'
    );
  }
}

export const recordingService = new RecordingService();
