import { afterAll, describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import request from 'supertest';
import app from '../src/server';
import { config } from '../src/config/env';
import { generateSessionToken } from '../src/services/authService';
import { recordingService } from '../src/services/recordingService';

describe('Backend Security, Validation, and Authenticated Media Streaming', () => {
  const uniqueSuffix = `sec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const ownerId = `owner-${uniqueSuffix}`;
  const otherId = `other-${uniqueSuffix}`;
  const ownerToken = generateSessionToken(`g-${ownerId}`, ownerId, `${ownerId}@example.com`);
  const otherToken = generateSessionToken(`g-${otherId}`, otherId, `${otherId}@example.com`);
  const createdIds: string[] = [];

  afterAll(() => {
    const uploadsDir = path.resolve(config.UPLOADS_DIR);
    for (const id of createdIds) {
      if (recordingService.getRecordingById(id)) {
        recordingService.deleteRecording(id, uploadsDir);
      }
    }
  });

  it('does not expose public /uploads static files', async () => {
    const res = await request(app).get('/uploads/nonexistent.wav');
    expect(res.status).toBe(404);
  });

  it('rejects spoofed media upload containing plain text disguised as WAV', async () => {
    const fakeBuffer = Buffer.from('<script>alert("xss")</script>', 'utf8');
    const res = await request(app)
      .post('/api/recordings/upload')
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', fakeBuffer, {
        filename: 'malicious.wav',
        contentType: 'audio/wav',
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_MEDIA_SIGNATURE');

    // Ensure no metadata record was saved for the rejected upload
    const listRes = await request(app)
      .get('/api/recordings')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(0);
  });

  it('enforces auth, ownership, and Range streaming on GET /api/recordings/:id/media', async () => {
    const audioPayload = Buffer.from(
      'RIFF\x24\x00\x00\x00WAVEfmt \x10\x00\x00\x00data\x00\x00',
      'binary'
    );
    const uploadRes = await request(app)
      .post('/api/recordings/upload')
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', audioPayload, {
        filename: '../../tricky-name.wav',
        contentType: 'audio/wav',
      });

    expect(uploadRes.status).toBe(201);
    const id = uploadRes.body.data.id as string;
    createdIds.push(id);
    // Stored filename should not keep raw traversal segments
    expect(uploadRes.body.data.filename).not.toContain('..');

    const unauth = await request(app).get(`/api/recordings/${id}/media`);
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .get(`/api/recordings/${id}/media`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbidden.status).toBe(403);

    const fullRes = await request(app)
      .get(`/api/recordings/${id}/media`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(fullRes.status).toBe(200);
    expect(fullRes.headers['accept-ranges']).toBe('bytes');
    expect(Buffer.from(fullRes.body).length).toBe(audioPayload.length);

    const rangeRes = await request(app)
      .get(`/api/recordings/${id}/media`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Range', 'bytes=0-3');
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers['content-range']).toBe(`bytes 0-3/${audioPayload.length}`);
    expect(Buffer.from(rangeRes.body).toString('ascii')).toBe('RIFF');
  });

  it('rejects invalid input via Zod validation middleware', async () => {
    const longQuery = 'a'.repeat(205);
    const searchRes = await request(app)
      .get(`/api/recordings?q=${longQuery}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(searchRes.status).toBe(400);
    expect(searchRes.body.code).toBe('VALIDATION_ERROR');

    const kmRes = await request(app)
      .post('/api/recordings/valid-id/key-moments')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ time: '', label: '' });
    expect(kmRes.status).toBe(400);
    expect(kmRes.body.code).toBe('VALIDATION_ERROR');
  });
});
