import { describe, expect, it } from 'vitest';
import {
  formatBytes,
  getMimeType,
  isAudioFile,
  isVideoFile,
  validateFileType,
} from '../src/utils/fileUtils';

describe('fileUtils Unit Tests', () => {
  describe('formatBytes', () => {
    it('handles zero, negative, and non-finite inputs safely', () => {
      expect(formatBytes(0)).toBe('0 B');
      expect(formatBytes(-512)).toBe('0 B');
      expect(formatBytes(Number.NaN)).toBe('0 B');
      expect(formatBytes(Number.POSITIVE_INFINITY)).toBe('0 B');
    });

    it('formats byte sizes across B, KB, MB, GB, and TB', () => {
      expect(formatBytes(512)).toBe('512 B');
      expect(formatBytes(1024)).toBe('1 KB');
      expect(formatBytes(1572864)).toBe('1.5 MB');
      expect(formatBytes(1073741824)).toBe('1 GB');
      expect(formatBytes(1099511627776)).toBe('1 TB');
    });
  });

  describe('getMimeType', () => {
    it('resolves supported audio and video extensions case-insensitively', () => {
      expect(getMimeType('meeting.wav')).toBe('audio/wav');
      expect(getMimeType('voice.MP3')).toBe('audio/mpeg');
      expect(getMimeType('clip.m4a')).toBe('audio/mp4');
      expect(getMimeType('track.aac')).toBe('audio/aac');
      expect(getMimeType('studio.flac')).toBe('audio/flac');
      expect(getMimeType('screen.mp4')).toBe('video/mp4');
      expect(getMimeType('recording.mkv')).toBe('video/x-matroska');
      expect(getMimeType('call.webm')).toBe('video/webm');
      expect(getMimeType('old.avi')).toBe('video/x-msvideo');
      expect(getMimeType('mobile.mov')).toBe('video/quicktime');
    });

    it('falls back to application/octet-stream for unknown extensions', () => {
      expect(getMimeType('notes.txt')).toBe('application/octet-stream');
      expect(getMimeType('README')).toBe('application/octet-stream');
    });
  });

  describe('isAudioFile, isVideoFile, and validateFileType', () => {
    it('detects audio and video MIME types', () => {
      expect(isAudioFile('audio/wav')).toBe(true);
      expect(isAudioFile('video/mp4')).toBe(false);
      expect(isVideoFile('video/webm')).toBe(true);
      expect(isVideoFile('audio/mpeg')).toBe(false);
    });

    it('validates exact matches and wildcard patterns correctly', () => {
      expect(validateFileType('audio/wav', ['audio/wav', 'audio/mpeg'])).toBe(true);
      expect(validateFileType('audio/flac', ['audio/*'])).toBe(true);
      expect(validateFileType('audio-malicious/exe', ['audio/*'])).toBe(false);
      expect(validateFileType('application/pdf', ['audio/*', 'video/*'])).toBe(false);
    });
  });
});
