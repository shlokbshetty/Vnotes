import { describe, expect, it } from 'vitest';
import {
  extractFileType,
  formatBytes,
  formatCompactSize,
  formatDate,
  formatDateTime,
  formatDuration,
  formatTime,
  generateWaveformHeights,
  getMediaIcon,
  truncateFilename,
} from './formatters';

describe('formatters utilities', () => {
  it('formats byte sizes cleanly across units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1572864)).toBe('1.5 MB');
  });

  it('formats compact file sizes matching UI badge expectations', () => {
    expect(formatCompactSize(500)).toBe('500 B');
    expect(formatCompactSize(1536)).toBe('1.5 KB');
    expect(formatCompactSize(1258291)).toBe('1.2 MB');
  });

  it('formats dates and timestamps readably', () => {
    const iso = '2026-06-15T14:30:00Z';
    expect(formatDate(iso)).toContain('2026');
    expect(formatDateTime(iso)).toContain('2026');
  });

  it('formats durations and long playback times accurately', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65.9)).toBe('1:05');
    expect(formatTime(125)).toBe('2:05');
    expect(formatTime(3661)).toBe('1:01:01');
  });

  it('extracts file types, media icons, and truncates long filenames', () => {
    expect(extractFileType('audio/wav')).toBe('WAV');
    expect(extractFileType('invalid')).toBe('UNKNOWN');
    expect(getMediaIcon(true)).toBe('video_file');
    expect(getMediaIcon(false)).toBe('audio_file');
    expect(truncateFilename('short.wav', 20)).toBe('short.wav');
    expect(truncateFilename('very-long-architecture-recording-session.wav', 20)).toBe(
      'very-long-arc...wav'
    );
  });

  it('generates deterministic bounded waveform heights', () => {
    const first = generateWaveformHeights('rec-abc', 40);
    const second = generateWaveformHeights('rec-abc', 40);
    const different = generateWaveformHeights('rec-xyz', 40);

    expect(first).toHaveLength(40);
    expect(first).toEqual(second);
    expect(first).not.toEqual(different);
    first.forEach((value) => {
      expect(value).toBeGreaterThanOrEqual(20);
      expect(value).toBeLessThanOrEqual(90);
    });
  });
});
