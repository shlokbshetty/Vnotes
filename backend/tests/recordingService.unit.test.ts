import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { RecordingService } from '../src/services/recordingService';

describe('RecordingService Unit Tests', () => {
  let tempDir: string;
  let recordingsPath: string;
  let uploadsDir: string;
  let service: RecordingService;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vnotes-rec-svc-'));
    recordingsPath = path.join(tempDir, 'recordings.json');
    uploadsDir = path.join(tempDir, 'uploads');
    fs.mkdirSync(uploadsDir, { recursive: true });
    service = new RecordingService(recordingsPath);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it('creates audio and video recording metadata with unique UUIDs and owner ID', () => {
    const audio = service.createRecording('file-1.wav', 'standup.wav', 1024, 'audio/wav', 'user-1');
    const video = service.createRecording('file-2.mp4', 'demo.mp4', 4096, 'video/mp4', 'user-2');

    expect(audio.id).toBeTruthy();
    expect(video.id).toBeTruthy();
    expect(audio.id).not.toBe(video.id);
    expect(audio.isVideo).toBe(false);
    expect(video.isVideo).toBe(true);
    expect(audio.user_id).toBe('user-1');
    expect(video.user_id).toBe('user-2');
    expect(new Date(audio.createdAt).toString()).not.toBe('Invalid Date');
  });

  it('persists recordings and retrieves by ID in O(1) using in-memory index', () => {
    const created = service.createRecording(
      'a.wav',
      'Architecture Sync.wav',
      2048,
      'audio/wav',
      'user-1'
    );
    service.addRecording(created);

    const fetched = service.getRecordingById(created.id);
    expect(fetched).toEqual(created);
    expect(service.getRecordingById('missing-id')).toBeNull();
  });

  it('serves cached reads without re-reading disk until mtime/size changes or cache invalidates', () => {
    const created = service.createRecording(
      'cached.wav',
      'Cache Test.wav',
      512,
      'audio/wav',
      'user-1'
    );
    service.addRecording(created);

    const readSpy = vi.spyOn(fs, 'readFileSync');
    expect(service.getAllRecordings(undefined, 'user-1')).toHaveLength(1);
    expect(service.getRecordingById(created.id)?.originalName).toBe('Cache Test.wav');
    expect(readSpy).not.toHaveBeenCalled();

    // External modification with different content length triggers cache refresh
    const externalRecord = {
      ...created,
      id: 'external-id',
      originalName: 'External Update.wav',
    };
    fs.writeFileSync(recordingsPath, JSON.stringify([created, externalRecord], null, 2));

    expect(service.getAllRecordings(undefined, 'user-1')).toHaveLength(2);
    expect(readSpy).toHaveBeenCalledTimes(1);

    // Explicit invalidation forces next read from disk
    service.invalidateCache();
    expect(service.getRecordingById('external-id')?.originalName).toBe('External Update.wav');
    expect(readSpy).toHaveBeenCalledTimes(2);
  });

  it('filters recordings by userId and searches case-insensitively across name, transcription, and summary', () => {
    const r1 = service.createRecording('1.wav', 'Design Review.wav', 100, 'audio/wav', 'user-a');
    const r2 = service.createRecording('2.wav', 'Sprint Retro.wav', 100, 'audio/wav', 'user-a');
    const r3 = service.createRecording('3.wav', 'Private Design.wav', 100, 'audio/wav', 'user-b');
    service.addRecording(r1);
    service.addRecording(r2);
    service.addRecording(r3);

    service.updateRecordingTranscription(r2.id, 'Discussed Postgres migration timeline');
    service.updateRecordingSummary(r1.id, 'Finalized WCAG contrast tokens');

    expect(service.getAllRecordings(undefined, 'user-a')).toHaveLength(2);
    expect(service.getAllRecordings(undefined, 'user-b')).toHaveLength(1);
    expect(service.getAllRecordings('DESIGN', 'user-a').map((r) => r.id)).toEqual([r1.id]);
    expect(service.getAllRecordings('postgres', 'user-a').map((r) => r.id)).toEqual([r2.id]);
    expect(service.getAllRecordings('wcag', 'user-a').map((r) => r.id)).toEqual([r1.id]);
  });

  it('updates transcription, summary, and key moments cleanly', () => {
    const rec = service.createRecording('notes.wav', 'Notes.wav', 500, 'audio/wav', 'user-1');
    service.addRecording(rec);

    const withTranscript = service.updateRecordingTranscription(rec.id, 'Hello world');
    expect(withTranscript?.transcription).toBe('Hello world');

    const withSummary = service.updateRecordingSummary(
      rec.id,
      'Brief summary',
      ['Key 1'],
      ['Action 1']
    );
    expect(withSummary?.summary).toBe('Brief summary');
    expect(withSummary?.keyPoints).toEqual(['Key 1']);
    expect(withSummary?.actionItems).toEqual(['Action 1']);

    const withMoment = service.addKeyMoment(rec.id, '01:15', 'Decision reached');
    expect(withMoment?.keyMoments).toEqual([{ time: '01:15', label: 'Decision reached' }]);

    const afterRemove = service.removeKeyMoment(rec.id, '01:15');
    expect(afterRemove?.keyMoments).toEqual([]);

    expect(service.updateRecordingTranscription('unknown', 'x')).toBeNull();
    expect(service.updateRecordingSummary('unknown', 'x')).toBeNull();
    expect(service.addKeyMoment('unknown', '00:10', 'test')).toBeNull();
    expect(service.removeKeyMoment('unknown', '00:10')).toBeNull();
  });

  it('deletes metadata and underlying disk file while returning false for nonexistent IDs', () => {
    const filename = 'to-delete.wav';
    const filePath = path.join(uploadsDir, filename);
    fs.writeFileSync(filePath, 'dummy audio bytes');

    const rec = service.createRecording(filename, 'To Delete.wav', 17, 'audio/wav', 'user-1');
    service.addRecording(rec);

    expect(fs.existsSync(filePath)).toBe(true);
    expect(service.deleteRecording(rec.id, uploadsDir)).toBe(true);
    expect(fs.existsSync(filePath)).toBe(false);
    expect(service.getRecordingById(rec.id)).toBeNull();
    expect(service.deleteRecording('does-not-exist', uploadsDir)).toBe(false);
  });
});
