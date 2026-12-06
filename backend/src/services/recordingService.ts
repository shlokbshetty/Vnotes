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

export class RecordingService {
  private cache: Recording[] | null = null;
  private indexById: Map<string, Recording> = new Map();
  private lastMtimeMs = -1;
  private lastSize = -1;

  constructor(private readonly recordingsFile: string = RECORDINGS_FILE) {}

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

      const raw = fs.readFileSync(this.recordingsFile, 'utf8');
      const parsed = JSON.parse(raw) as Recording[];
      this.cache = Array.isArray(parsed) ? parsed : [];
      this.rebuildIndex(this.cache);
      this.lastMtimeMs = stats.mtimeMs;
      this.lastSize = stats.size;
      return this.cache;
    }

    const raw = fs.readFileSync(this.recordingsFile, 'utf8');
    const parsed = JSON.parse(raw) as Recording[];
    this.cache = Array.isArray(parsed) ? parsed : [];
    this.rebuildIndex(this.cache);
    return this.cache;
  }

  private readRecordings(): Recording[] {
    try {
      return [...this.ensureCacheFresh()];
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
      fs.writeFileSync(this.recordingsFile, JSON.stringify(recordings, null, 2));
      this.cache = [...recordings];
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
      createdAt: new Date().toISOString()
    };

    logger.info('Recording created', { id: recording.id, filename, userId });
    return recording;
  }

  addRecording(recording: Recording): Recording {
    try {
      const recordings = this.readRecordings();
      recordings.push(recording);
      this.writeRecordings(recordings);
      logger.info('Recording added to metadata', { id: recording.id });
      return recording;
    } catch (error) {
      logger.error('Failed to add recording', error);
      throw error;
    }
  }

  getAllRecordings(searchQuery?: string, userId?: string): Recording[] {
    try {
      let recordings = this.readRecordings();

      if (userId) {
        recordings = recordings.filter(r => r.user_id === userId);
      }

      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        recordings = recordings.filter(r =>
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
      return this.indexById.get(id) ?? null;
    } catch (error) {
      logger.error('Failed to get recording by id', { id, error });
      return null;
    }
  }

  deleteRecording(id: string, uploadsDir: string): boolean {
    try {
      const recordings = this.readRecordings();
      const recordingIndex = recordings.findIndex(r => r.id === id);

      if (recordingIndex === -1) {
        logger.warn('Recording not found for deletion', { id });
        return false;
      }

      const recording = recordings[recordingIndex];
      const filePath = path.join(uploadsDir, recording.filename);

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        logger.info('Recording file deleted', { filename: recording.filename });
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
    try {
      const recordings = this.readRecordings();
      const recording = recordings.find(r => r.id === id);

      if (!recording) {
        logger.warn('Recording not found for transcription update', { id });
        return null;
      }

      const updated: Recording = { ...recording, transcription };
      const index = recordings.indexOf(recording);
      recordings[index] = updated;
      this.writeRecordings(recordings);
      logger.info('Recording transcription updated', { id });

      return updated;
    } catch (error) {
      logger.error('Failed to update recording transcription', { id, error });
      throw error;
    }
  }

  updateRecordingSummary(
    id: string,
    summary: string,
    keyPoints: string[] = [],
    actionItems: string[] = []
  ): Recording | null {
    try {
      const recordings = this.readRecordings();
      const recording = recordings.find(r => r.id === id);

      if (!recording) {
        logger.warn('Recording not found for summary update', { id });
        return null;
      }

      const updated: Recording = {
        ...recording,
        summary,
        keyPoints,
        actionItems
      };
      const index = recordings.indexOf(recording);
      recordings[index] = updated;
      this.writeRecordings(recordings);
      logger.info('Recording summary updated', { id });

      return updated;
    } catch (error) {
      logger.error('Failed to update recording summary', { id, error });
      throw error;
    }
  }

  addKeyMoment(id: string, time: string, label: string): Recording | null {
    try {
      const recordings = this.readRecordings();
      const recording = recordings.find(r => r.id === id);

      if (!recording) {
        logger.warn('Recording not found for key moment', { id });
        return null;
      }

      const updated: Recording = {
        ...recording,
        keyMoments: [...(recording.keyMoments ?? []), { time, label }]
      };
      const index = recordings.indexOf(recording);
      recordings[index] = updated;
      this.writeRecordings(recordings);
      logger.info('Key moment added', { id, time });

      return updated;
    } catch (error) {
      logger.error('Failed to add key moment', { id, error });
      throw error;
    }
  }

  removeKeyMoment(id: string, time: string): Recording | null {
    try {
      const recordings = this.readRecordings();
      const recording = recordings.find(r => r.id === id);

      if (!recording || !recording.keyMoments) {
        return null;
      }

      const updated: Recording = {
        ...recording,
        keyMoments: recording.keyMoments.filter(km => km.time !== time)
      };
      const index = recordings.indexOf(recording);
      recordings[index] = updated;
      this.writeRecordings(recordings);
      logger.info('Key moment removed', { id, time });

      return updated;
    } catch (error) {
      logger.error('Failed to remove key moment', { id, error });
      throw error;
    }
  }
}

export const recordingService = new RecordingService();
