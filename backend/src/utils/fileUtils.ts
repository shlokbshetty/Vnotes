/**
 * File utility functions
 * Reusable helpers for file operations, safe naming, and media signature inspection.
 */

import fs from 'fs';
import path from 'path';

const MIME_TYPES: Readonly<Record<string, string>> = {
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
  avi: 'video/x-msvideo',
  mov: 'video/quicktime',
};

const MIME_TO_EXT: Readonly<Record<string, string>> = {
  'audio/wav': '.wav',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/m4a': '.m4a',
  'audio/mp4': '.m4a',
  'audio/aac': '.aac',
  'audio/flac': '.flac',
  'audio/ogg': '.ogg',
  'audio/webm': '.webm',
  'video/mp4': '.mp4',
  'video/x-matroska': '.mkv',
  'video/mkv': '.mkv',
  'video/webm': '.webm',
  'video/avi': '.avi',
  'video/x-msvideo': '.avi',
  'video/quicktime': '.mov',
};

const ALLOWED_EXTENSIONS = new Set(Object.keys(MIME_TYPES).map((ext) => `.${ext}`));
const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

export const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), BYTE_UNITS.length - 1);
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${BYTE_UNITS[i]}`;
};

export const getMimeType = (filename: string): string => {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return MIME_TYPES[ext] || 'application/octet-stream';
};

export const isVideoFile = (mimeType: string): boolean => {
  return mimeType.startsWith('video/');
};

export const isAudioFile = (mimeType: string): boolean => {
  return mimeType.startsWith('audio/');
};

export const validateFileType = (mimeType: string, allowedTypes: string[]): boolean => {
  return allowedTypes.some((type) => {
    if (type.endsWith('/*')) {
      return mimeType.startsWith(type.slice(0, -1));
    }
    return mimeType === type;
  });
};

/**
 * Resolves a safe allowlisted file extension without trusting arbitrary originalname paths.
 */
export function getSafeMediaExtension(originalname: string, mimetype: string): string {
  const rawExt = path.extname(path.basename(originalname)).toLowerCase();
  if (ALLOWED_EXTENSIONS.has(rawExt)) {
    return rawExt;
  }
  return MIME_TO_EXT[mimetype.toLowerCase()] || '.bin';
}

/**
 * Verifies the leading file magic bytes match known audio/video containers
 * so spoofed HTML/executable/text uploads are rejected even with a fake Content-Type.
 */
export function hasValidMediaSignature(filePath: string): boolean {
  let fd: number | null = null;
  try {
    const stats = fs.statSync(filePath);
    if (!stats.isFile() || stats.size < 4) {
      return false;
    }

    const buffer = Buffer.alloc(16);
    fd = fs.openSync(filePath, 'r');
    const bytesRead = fs.readSync(fd, buffer, 0, 16, 0);
    if (bytesRead < 4) {
      return false;
    }

    // WAV / AVI: "RIFF"
    if (buffer.subarray(0, 4).toString('ascii') === 'RIFF') return true;
    // FLAC: "fLaC"
    if (buffer.subarray(0, 4).toString('ascii') === 'fLaC') return true;
    // OGG / Opus: "OggS"
    if (buffer.subarray(0, 4).toString('ascii') === 'OggS') return true;
    // MP3 ID3v2 tag: "ID3"
    if (buffer.subarray(0, 3).toString('ascii') === 'ID3') return true;
    // MPEG ADTS / MP3 raw frame sync (0xFF followed by top 3 bits set)
    if (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) return true;
    // WebM / Matroska (EBML header): 1A 45 DF A3
    if (
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    ) {
      return true;
    }
    // ISO Base Media File Format (MP4, M4A, QuickTime MOV): "ftyp" at offset 4
    if (bytesRead >= 8 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') return true;

    return false;
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      fs.closeSync(fd);
    }
  }
}
