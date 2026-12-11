/**
 * Sync Uploads with Metadata
 * Ensures files in the configured uploads folder are tracked in SQLite metadata.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { config } from '../config/env';
import { logger } from './logger';
import { getMimeType, isVideoFile } from './fileUtils';
import { recordingService, Recording } from '../services/recordingService';

const UPLOADS_DIR = path.resolve(__dirname, '../../', config.UPLOADS_DIR);

export const syncUploadsWithMetadata = () => {
  try {
    logger.info('Starting uploads sync...');

    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      logger.info('Created uploads directory');
      return;
    }

    const recordings = recordingService.getAllRecordings();
    const existingFilenames = new Set(recordings.map((r) => r.filename));
    const files = fs.readdirSync(UPLOADS_DIR);

    let addedCount = 0;

    for (const filename of files) {
      if (filename === '.gitkeep' || filename.startsWith('.')) {
        continue;
      }

      if (!existingFilenames.has(filename)) {
        const filePath = path.join(UPLOADS_DIR, filename);
        const stats = fs.statSync(filePath);
        if (!stats.isFile()) {
          continue;
        }

        const mimeType = getMimeType(filename);
        const newRecording: Recording = {
          id: crypto.randomUUID(),
          filename,
          originalName: filename,
          duration: 0,
          size: stats.size,
          type: mimeType,
          isVideo: isVideoFile(mimeType),
          createdAt: new Date(stats.birthtime).toISOString(),
        };

        recordingService.addRecording(newRecording);
        existingFilenames.add(filename);
        addedCount++;
        logger.info('Added missing file to metadata', { filename });
      }
    }

    logger.info('Uploads sync completed', { addedCount, totalFiles: files.length });
  } catch (error) {
    logger.error('Error syncing uploads', error);
  }
};
