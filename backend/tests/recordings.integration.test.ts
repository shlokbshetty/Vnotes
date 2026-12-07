import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import request from 'supertest';
import app from '../src/server';
import { config } from '../src/config/env';
import { generateSessionToken } from '../src/services/authService';
import { recordingService } from '../src/services/recordingService';

describe('Recordings and User Profile API Integration Tests', () => {
  const uniqueSuffix = `integ-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const userA = `userA-${uniqueSuffix}`;
  const userB = `userB-${uniqueSuffix}`;
  let tokenA: string;
  let tokenB: string;
  const createdRecordingIds: string[] = [];

  beforeAll(() => {
    fs.mkdirSync(path.resolve(config.UPLOADS_DIR), { recursive: true });
    tokenA = generateSessionToken(`google-${userA}`, userA, `${userA}@example.com`);
    tokenB = generateSessionToken(`google-${userB}`, userB, `${userB}@example.com`);
  });

  afterAll(() => {
    const uploadsDir = path.resolve(config.UPLOADS_DIR);
    for (const id of createdRecordingIds) {
      if (recordingService.getRecordingById(id)) {
        recordingService.deleteRecording(id, uploadsDir);
      }
    }
  });

  it('GET /health responds with ok status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /api/user/profile enforces auth and returns authenticated profile', async () => {
    const unauth = await request(app).get('/api/user/profile');
    expect(unauth.status).toBe(401);

    const auth = await request(app)
      .get('/api/user/profile')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(auth.status).toBe(200);
    expect(auth.body.success).toBe(true);
    expect(auth.body.user.user_id).toBe(userA);
    expect(auth.body.user.email).toBe(`${userA}@example.com`);
  });

  it('supports upload, user-isolated listing, search, key moments, transcribe, summary, and delete lifecycle', async () => {
    // 1. Upload without file returns 400
    const missingFileRes = await request(app)
      .post('/api/recordings/upload')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(missingFileRes.status).toBe(400);
    expect(missingFileRes.body.code).toBe('NO_FILE');

    // 2. Upload valid audio buffer
    const audioBuffer = Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt \x10\x00\x00\x00', 'binary');
    const uploadRes = await request(app)
      .post('/api/recordings/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', audioBuffer, {
        filename: `sprint-planning-${uniqueSuffix}.wav`,
        contentType: 'audio/wav',
      });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.success).toBe(true);
    const recordingId = uploadRes.body.data.id as string;
    createdRecordingIds.push(recordingId);
    expect(uploadRes.body.data.user_id).toBe(userA);

    // 3. List recordings enforces ownership isolation and search query
    const listA = await request(app)
      .get(`/api/recordings?q=${encodeURIComponent(uniqueSuffix)}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listA.status).toBe(200);
    expect(listA.body.data).toHaveLength(1);
    expect(listA.body.data[0].id).toBe(recordingId);

    const listB = await request(app)
      .get('/api/recordings')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data.some((r: { id: string }) => r.id === recordingId)).toBe(false);

    // 4. Get single recording enforces 403 cross-user and 404 nonexistent
    const getOwn = await request(app)
      .get(`/api/recordings/${recordingId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(getOwn.status).toBe(200);

    const getOther = await request(app)
      .get(`/api/recordings/${recordingId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(getOther.status).toBe(403);

    const getMissing = await request(app)
      .get('/api/recordings/nonexistent-id')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(getMissing.status).toBe(404);

    // 5. Key moments CRUD
    const addKm = await request(app)
      .post(`/api/recordings/${recordingId}/key-moments`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ time: '00:45', label: 'Action Item' });
    expect(addKm.status).toBe(200);
    expect(addKm.body.data.keyMoments).toEqual([{ time: '00:45', label: 'Action Item' }]);

    const delKm = await request(app)
      .delete(`/api/recordings/${recordingId}/key-moments`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ time: '00:45' });
    expect(delKm.status).toBe(200);
    expect(delKm.body.data.keyMoments).toEqual([]);

    // 6. Summary before transcription fails with 400
    const preSummary = await request(app)
      .post(`/api/recordings/${recordingId}/summary`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(preSummary.status).toBe(400);

    // 7. Transcribe and summarize
    const transcribeRes = await request(app)
      .post(`/api/recordings/${recordingId}/transcribe`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(transcribeRes.status).toBe(200);
    expect(typeof transcribeRes.body.data.transcription).toBe('string');
    expect(transcribeRes.body.data.transcription.length).toBeGreaterThan(0);

    const summaryRes = await request(app)
      .post(`/api/recordings/${recordingId}/summary`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(summaryRes.status).toBe(200);
    expect(typeof summaryRes.body.data.summary).toBe('string');

    // 8. Cross-user delete blocked (403); owner delete succeeds (200) -> subsequent GET 404
    const delOther = await request(app)
      .delete(`/api/recordings/${recordingId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(delOther.status).toBe(403);

    const delOwn = await request(app)
      .delete(`/api/recordings/${recordingId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delOwn.status).toBe(200);

    const afterDelete = await request(app)
      .get(`/api/recordings/${recordingId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(afterDelete.status).toBe(404);
  });
});
