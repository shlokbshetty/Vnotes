/**
 * Shared HTTP Range Media Streaming Helper
 * Streams local audio/video files with 200 full and 206 Partial Content support.
 */

import { Request, Response } from 'express';
import fs from 'fs';
import { createErrorResponse } from './errorHandler';

export function streamMediaFile(
  req: Request,
  res: Response,
  filePath: string,
  contentType: string
): void {
  if (!fs.existsSync(filePath)) {
    res.status(404).json(createErrorResponse('Recording media not found', 'MEDIA_NOT_FOUND'));
    return;
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'private, max-age=3600');

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      res.status(416).json(createErrorResponse('Invalid Range header', 'INVALID_RANGE'));
      return;
    }

    const start = match[1] ? parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1;

    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      res.status(416).json(createErrorResponse('Requested range not satisfiable', 'INVALID_RANGE'));
      return;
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
}
