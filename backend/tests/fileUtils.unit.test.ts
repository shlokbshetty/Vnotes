import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  formatBytes,
  getMimeType,
  getSafeMediaExtension,
  hasValidMediaSignature,
  isAudioFile,
  isVideoFile,
  validateFileType,
} from '../src/utils/fileUtils';

describe('fileUtils Unit Tests', () => {
  const tempFiles: string[] = [];

  function writeTempBuffer(name: string, bytes: number[] | string): string {
    const filePath = path.join(os.tmpdir(), `vnotes-fu-${Date.now()}-${Math.random()}-${name}`);
    const content = typeof bytes === 'string' ? Buffer.from(bytes, 'utf8') : Buffer.from(bytes);
    fs.writeFileSync(filePath, content);
    tempFiles.push(filePath);
    return filePath;
  }

  afterEach(() => {
    while (tempFiles.length > 0) {
      const file = tempFiles.pop();
      if (file && fs.existsSync(file)) {
        fs.unlinkSync(file);
      }
    }
  });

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

  describe('getSafeMediaExtension', () => {
    it('keeps allowlisted extensions and strips traversal paths', () => {
      expect(getSafeMediaExtension('../../evil/recording.MP3', 'audio/mpeg')).toBe('.mp3');
      expect(getSafeMediaExtension('notes.webm', 'video/webm')).toBe('.webm');
    });

    it('falls back to MIME type mapping or .bin for untrusted extensions', () => {
      expect(getSafeMediaExtension('payload.html', 'audio/wav')).toBe('.wav');
      expect(getSafeMediaExtension('clip.exe', 'video/mp4')).toBe('.mp4');
      expect(getSafeMediaExtension('unknown.xyz', 'application/octet-stream')).toBe('.bin');
    });
  });

  describe('hasValidMediaSignature', () => {
    it('accepts valid WAV, FLAC, OGG, ID3/MP3, MP4 ftyp, and WebM headers', () => {
      expect(hasValidMediaSignature(writeTempBuffer('a.wav', [0x52, 0x49, 0x46, 0x46, 0, 0]))).toBe(
        true
      );
      expect(hasValidMediaSignature(writeTempBuffer('a.flac', [0x66, 0x4c, 0x61, 0x43, 0]))).toBe(
        true
      );
      expect(hasValidMediaSignature(writeTempBuffer('a.ogg', [0x4f, 0x67, 0x67, 0x53, 0]))).toBe(
        true
      );
      expect(hasValidMediaSignature(writeTempBuffer('a.mp3', [0x49, 0x44, 0x33, 0x04, 0]))).toBe(
        true
      );
      expect(hasValidMediaSignature(writeTempBuffer('raw.mp3', [0xff, 0xfb, 0x90, 0x00]))).toBe(
        true
      );
      expect(
        hasValidMediaSignature(
          writeTempBuffer('a.mp4', [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70])
        )
      ).toBe(true);
      expect(hasValidMediaSignature(writeTempBuffer('a.webm', [0x1a, 0x45, 0xdf, 0xa3, 0]))).toBe(
        true
      );
    });

    it('rejects spoofed text/HTML, short files, and missing paths', () => {
      expect(hasValidMediaSignature(writeTempBuffer('fake.wav', '<html>bad</html>'))).toBe(false);
      expect(hasValidMediaSignature(writeTempBuffer('tiny.wav', [0x52, 0x49]))).toBe(false);
      expect(hasValidMediaSignature(path.join(os.tmpdir(), 'does-not-exist-vnotes.wav'))).toBe(
        false
      );
    });
  });
});
