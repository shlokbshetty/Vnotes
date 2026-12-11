/**
 * Recording Service
 * Business logic and persistence for recording metadata, filtering, key moments, and usage stats.
 * Uses SQLite (via node:sqlite) by default, and supports legacy JSON-file mode when an explicit path is passed.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getDb } from '../db/database';
import { logger } from '../utils/logger';
import { isVideoFile } from '../utils/fileUtils';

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
  notes?: string;
  transcription?: string;
  summary?: string;
  keyPoints?: string[];
  actionItems?: string[];
  keyMoments?: KeyMoment[];
  tags?: string[];
  folderId?: string | null;
  isFavorite?: boolean;
  isArchived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface RecordingQueryOptions {
  q?: string;
  userId?: string;
  type?: 'audio' | 'video';
  favorite?: boolean;
  archived?: boolean;
  folderId?: string;
  tag?: string;
  status?: 'transcribed' | 'pending';
  sort?: 'newest' | 'oldest' | 'duration' | 'title';
}

export interface RecordingPatchInput {
  originalName?: string;
  notes?: string;
  transcription?: string;
  tags?: string[];
  folderId?: string | null;
  isFavorite?: boolean;
  isArchived?: boolean;
  duration?: number;
}

export interface UserUsageStats {
  recordingCount: number;
  storageBytes: number;
  monthlyTranscriptionMinutes: number;
}

interface RecordingRow {
  id: string;
  user_id: string | null;
  filename: string;
  original_name: string;
  duration: number;
  size: number;
  type: string;
  is_video: number;
  notes: string;
  transcription: string | null;
  summary: string | null;
  key_points_json: string | null;
  action_items_json: string | null;
  key_moments_json: string | null;
  tags_json: string | null;
  folder_id: string | null;
  is_favorite: number;
  is_archived: number;
  created_at: string;
  updated_at: string;
}

function cloneRecording(rec: Recording): Recording {
  return {
    ...rec,
    ...(rec.keyPoints ? { keyPoints: [...rec.keyPoints] } : {}),
    ...(rec.actionItems ? { actionItems: [...rec.actionItems] } : {}),
    ...(rec.keyMoments ? { keyMoments: rec.keyMoments.map((km) => ({ ...km })) } : {}),
    ...(rec.tags ? { tags: [...rec.tags] } : {}),
  };
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapRowToRecording(row: RecordingRow): Recording {
  const keyPoints = safeJsonParse<string[] | null>(row.key_points_json, null);
  const actionItems = safeJsonParse<string[] | null>(row.action_items_json, null);
  const keyMoments = safeJsonParse<KeyMoment[] | null>(row.key_moments_json, null);
  const tags = safeJsonParse<string[]>(row.tags_json, []);

  const rec: Recording = {
    id: row.id,
    filename: row.filename,
    originalName: row.original_name,
    duration: Number(row.duration) || 0,
    size: Number(row.size) || 0,
    type: row.type,
    isVideo: Boolean(row.is_video),
    notes: row.notes ?? '',
    tags,
    folderId: row.folder_id ?? null,
    isFavorite: Boolean(row.is_favorite),
    isArchived: Boolean(row.is_archived),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (row.user_id !== null) rec.user_id = row.user_id;
  if (row.transcription !== null) rec.transcription = row.transcription;
  if (row.summary !== null) rec.summary = row.summary;
  if (keyPoints !== null && row.summary !== null) rec.keyPoints = keyPoints;
  if (actionItems !== null && row.summary !== null) rec.actionItems = actionItems;
  if (keyMoments !== null && row.key_moments_json !== null) rec.keyMoments = keyMoments;

  return rec;
}

function removeMediaFileIfExists(uploadsDir: string, filename: string): void {
  const safeFilename = path.basename(filename);
  const filePath = path.join(uploadsDir, safeFilename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    logger.info('Recording file deleted', { filename: safeFilename });
  }
}

export class RecordingService {
  private cache: Recording[] | null = null;
  private indexById: Map<string, Recording> = new Map();
  private lastMtimeMs = -1;
  private lastSize = -1;
  private readonly useJsonStore: boolean;

  constructor(private readonly recordingsFile?: string) {
    this.useJsonStore = Boolean(recordingsFile);
  }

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
    if (!this.recordingsFile) return [];
    const raw = fs.readFileSync(this.recordingsFile, 'utf8').trim();
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as Recording[]) : [];
  }

  private ensureCacheFresh(): Recording[] {
    if (!this.recordingsFile || !fs.existsSync(this.recordingsFile)) {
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

  private readJsonRecordings(): Recording[] {
    try {
      return this.ensureCacheFresh().map(cloneRecording);
    } catch (error) {
      logger.error('Failed to read recordings', error);
      this.invalidateCache();
      return [];
    }
  }

  private writeJsonRecordings(recordings: Recording[]): void {
    if (!this.recordingsFile) return;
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
      if (this.useJsonStore) {
        const recordings = this.readJsonRecordings();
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
        this.writeJsonRecordings(recordings);
        logger.info(`Recording ${actionLabel} updated`, { id });
        return cloneRecording(updated);
      }

      const existing = this.getRecordingById(id);
      if (!existing) {
        logger.warn(`Recording not found for ${actionLabel}`, { id });
        return null;
      }

      const updated = updater(existing);
      if (!updated) {
        return null;
      }

      const now = new Date().toISOString();
      const db = getDb();
      db.prepare(
        `UPDATE recordings SET
          original_name = ?,
          duration = ?,
          notes = ?,
          transcription = ?,
          summary = ?,
          key_points_json = ?,
          action_items_json = ?,
          key_moments_json = ?,
          tags_json = ?,
          folder_id = ?,
          is_favorite = ?,
          is_archived = ?,
          updated_at = ?
        WHERE id = ?`
      ).run(
        updated.originalName,
        updated.duration ?? 0,
        updated.notes ?? '',
        updated.transcription ?? null,
        updated.summary ?? null,
        JSON.stringify(updated.keyPoints ?? []),
        JSON.stringify(updated.actionItems ?? []),
        updated.keyMoments !== undefined ? JSON.stringify(updated.keyMoments) : null,
        JSON.stringify(updated.tags ?? []),
        updated.folderId ?? null,
        updated.isFavorite ? 1 : 0,
        updated.isArchived ? 1 : 0,
        now,
        id
      );

      logger.info(`Recording ${actionLabel} updated`, { id });
      return this.getRecordingById(id);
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
    const now = new Date().toISOString();
    const recording: Recording = {
      id: crypto.randomUUID(),
      filename,
      originalName,
      duration: 0,
      size,
      type: mimeType,
      isVideo: isVideoFile(mimeType),
      user_id: userId,
      notes: '',
      tags: [],
      folderId: null,
      isFavorite: false,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };

    logger.info('Recording created', { id: recording.id, filename, userId });
    return recording;
  }

  addRecording(recording: Recording): Recording {
    try {
      const now = recording.updatedAt || recording.createdAt || new Date().toISOString();
      if (this.useJsonStore) {
        const recordings = this.readJsonRecordings();
        const stored = cloneRecording(recording);
        recordings.push(stored);
        this.writeJsonRecordings(recordings);
        logger.info('Recording added to metadata', { id: stored.id });
        return cloneRecording(stored);
      }

      const db = getDb();
      db.prepare(
        `INSERT INTO recordings (
          id, user_id, filename, original_name, duration, size, type, is_video,
          notes, transcription, summary, key_points_json, action_items_json,
          key_moments_json, tags_json, folder_id, is_favorite, is_archived,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        recording.id,
        recording.user_id ?? null,
        recording.filename,
        recording.originalName,
        recording.duration ?? 0,
        recording.size ?? 0,
        recording.type,
        recording.isVideo ? 1 : 0,
        recording.notes ?? '',
        recording.transcription ?? null,
        recording.summary ?? null,
        JSON.stringify(recording.keyPoints ?? []),
        JSON.stringify(recording.actionItems ?? []),
        recording.keyMoments !== undefined ? JSON.stringify(recording.keyMoments) : null,
        JSON.stringify(recording.tags ?? []),
        recording.folderId ?? null,
        recording.isFavorite ? 1 : 0,
        recording.isArchived ? 1 : 0,
        recording.createdAt,
        now
      );

      logger.info('Recording added to metadata', { id: recording.id });
      return this.getRecordingById(recording.id) ?? cloneRecording(recording);
    } catch (error) {
      logger.error('Failed to add recording', error);
      throw error;
    }
  }

  getAllRecordings(searchQuery?: string, userId?: string): Recording[] {
    return this.queryRecordings({ q: searchQuery, userId, archived: undefined });
  }

  queryRecordings(options: RecordingQueryOptions = {}): Recording[] {
    try {
      let recordings: Recording[];

      if (this.useJsonStore) {
        recordings = this.readJsonRecordings();
      } else {
        const db = getDb();
        const rows = options.userId
          ? (db
              .prepare('SELECT * FROM recordings WHERE user_id = ?')
              .all(options.userId) as unknown as RecordingRow[])
          : (db.prepare('SELECT * FROM recordings').all() as unknown as RecordingRow[]);
        recordings = rows.map(mapRowToRecording);
      }

      if (options.userId && this.useJsonStore) {
        recordings = recordings.filter((r) => r.user_id === options.userId);
      }

      if (options.type === 'audio') {
        recordings = recordings.filter((r) => !r.isVideo);
      } else if (options.type === 'video') {
        recordings = recordings.filter((r) => r.isVideo);
      }

      if (options.favorite !== undefined) {
        recordings = recordings.filter((r) => Boolean(r.isFavorite) === options.favorite);
      }

      if (options.archived !== undefined) {
        recordings = recordings.filter((r) => Boolean(r.isArchived) === options.archived);
      }

      if (options.folderId !== undefined) {
        recordings = recordings.filter((r) => (r.folderId ?? null) === options.folderId);
      }

      if (options.tag) {
        const targetTag = options.tag.toLowerCase();
        recordings = recordings.filter((r) =>
          (r.tags ?? []).some((t) => t.toLowerCase() === targetTag)
        );
      }

      if (options.status === 'transcribed') {
        recordings = recordings.filter((r) => Boolean(r.transcription?.trim()));
      } else if (options.status === 'pending') {
        recordings = recordings.filter((r) => !r.transcription?.trim());
      }

      const trimmedQuery = options.q?.trim();
      if (trimmedQuery) {
        const query = trimmedQuery.toLowerCase();
        recordings = recordings.filter(
          (r) =>
            r.originalName.toLowerCase().includes(query) ||
            r.notes?.toLowerCase().includes(query) ||
            r.transcription?.toLowerCase().includes(query) ||
            r.summary?.toLowerCase().includes(query) ||
            (r.tags ?? []).some((t) => t.toLowerCase().includes(query))
        );
      }

      switch (options.sort) {
        case 'oldest':
          recordings.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          break;
        case 'duration':
          recordings.sort((a, b) => (b.duration || 0) - (a.duration || 0));
          break;
        case 'title':
          recordings.sort((a, b) => a.originalName.localeCompare(b.originalName));
          break;
        case 'newest':
        default:
          recordings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          break;
      }

      return recordings;
    } catch (error) {
      logger.error('Failed to query recordings', error);
      return [];
    }
  }

  getRecordingById(id: string): Recording | null {
    try {
      if (this.useJsonStore) {
        this.ensureCacheFresh();
        const found = this.indexById.get(id);
        return found ? cloneRecording(found) : null;
      }

      const db = getDb();
      const row = db.prepare('SELECT * FROM recordings WHERE id = ?').get(id) as
        RecordingRow | undefined;
      return row ? mapRowToRecording(row) : null;
    } catch (error) {
      logger.error('Failed to get recording by id', { id, error });
      return null;
    }
  }

  deleteRecording(id: string, uploadsDir: string): boolean {
    try {
      if (this.useJsonStore) {
        const recordings = this.readJsonRecordings();
        const recordingIndex = recordings.findIndex((r) => r.id === id);

        if (recordingIndex === -1) {
          logger.warn('Recording not found for deletion', { id });
          return false;
        }

        removeMediaFileIfExists(uploadsDir, recordings[recordingIndex].filename);
        recordings.splice(recordingIndex, 1);
        this.writeJsonRecordings(recordings);
        logger.info('Recording deleted from metadata', { id });
        return true;
      }

      const existing = this.getRecordingById(id);
      if (!existing) {
        logger.warn('Recording not found for deletion', { id });
        return false;
      }

      removeMediaFileIfExists(uploadsDir, existing.filename);
      const db = getDb();
      db.prepare('DELETE FROM recordings WHERE id = ?').run(id);
      logger.info('Recording deleted from metadata', { id });
      return true;
    } catch (error) {
      logger.error('Failed to delete recording', { id, error });
      throw error;
    }
  }

  deleteUserRecordings(userId: string, uploadsDir: string): number {
    const userRecordings = this.queryRecordings({ userId });
    for (const rec of userRecordings) {
      removeMediaFileIfExists(uploadsDir, rec.filename);
    }
    if (this.useJsonStore) {
      const remaining = this.readJsonRecordings().filter((r) => r.user_id !== userId);
      this.writeJsonRecordings(remaining);
      return userRecordings.length;
    }
    const db = getDb();
    db.prepare('DELETE FROM recordings WHERE user_id = ?').run(userId);
    return userRecordings.length;
  }

  updateRecordingDetails(id: string, patch: RecordingPatchInput): Recording | null {
    return this.updateRecording(
      id,
      (existing) => ({
        ...existing,
        ...(patch.originalName !== undefined ? { originalName: patch.originalName } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
        ...(patch.transcription !== undefined ? { transcription: patch.transcription } : {}),
        ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
        ...(patch.folderId !== undefined ? { folderId: patch.folderId } : {}),
        ...(patch.isFavorite !== undefined ? { isFavorite: patch.isFavorite } : {}),
        ...(patch.isArchived !== undefined ? { isArchived: patch.isArchived } : {}),
        ...(patch.duration !== undefined ? { duration: patch.duration } : {}),
      }),
      'details'
    );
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

  getUserUsageStats(userId: string): UserUsageStats {
    const recordings = this.queryRecordings({ userId });
    const now = new Date();
    const monthPrefix = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

    let storageBytes = 0;
    let monthlySeconds = 0;

    for (const rec of recordings) {
      storageBytes += rec.size || 0;
      if (rec.createdAt.startsWith(monthPrefix) && rec.transcription) {
        monthlySeconds += Math.max(rec.duration || 60, 60);
      }
    }

    return {
      recordingCount: recordings.length,
      storageBytes,
      monthlyTranscriptionMinutes: Math.round((monthlySeconds / 60) * 10) / 10,
    };
  }
}

export const recordingService = new RecordingService();
