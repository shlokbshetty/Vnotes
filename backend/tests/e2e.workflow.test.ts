import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';
import http from 'http';
import path from 'path';
import app from '../src/server';
import { config } from '../src/config/env';
import { generateSessionToken } from '../src/services/authService';
import { recordingService } from '../src/services/recordingService';

describe('Backend E2E Workflow Tests', () => {
  let server: http.Server;
  let baseUrl: string;
  const suffix = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const ownerId = `owner-${suffix}`;
  const otherId = `other-${suffix}`;
  const ownerToken = generateSessionToken(`g-${ownerId}`, ownerId, `${ownerId}@example.com`);
  const otherToken = generateSessionToken(`g-${otherId}`, otherId, `${otherId}@example.com`);
  const createdIds: string[] = [];

  beforeAll(async () => {
    fs.mkdirSync(path.resolve(config.UPLOADS_DIR), { recursive: true });
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        const port = typeof address === 'object' && address ? address.port : 0;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    const uploadsDir = path.resolve(config.UPLOADS_DIR);
    for (const id of createdIds) {
      if (recordingService.getRecordingById(id)) {
        recordingService.deleteRecording(id, uploadsDir);
      }
    }
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('serves health, root info, security headers, and cached pricing data', async () => {
    const health = await axios.get(`${baseUrl}/health`);
    expect(health.status).toBe(200);
    expect(health.data.status).toBe('ok');
    expect(health.headers['x-content-type-options']).toBe('nosniff');
    expect(health.headers['x-frame-options']).toBe('DENY');

    const root = await axios.get(`${baseUrl}/`);
    expect(root.status).toBe(200);
    expect(root.data.status).toBe('running');

    const pricing = await axios.get(`${baseUrl}/api/pricing`);
    expect(pricing.status).toBe(200);
    expect(pricing.headers['cache-control']).toContain('public');
    expect(Array.isArray(pricing.data.tiers)).toBe(true);
    expect(pricing.data.tiers.length).toBeGreaterThanOrEqual(2);
  });

  it('executes full authenticated voice-note lifecycle over live HTTP', async () => {
    const profileRes = await axios.get(`${baseUrl}/api/user/profile`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    expect(profileRes.status).toBe(200);
    expect(profileRes.data.user.user_id).toBe(ownerId);

    const form = new FormData();
    form.append('file', Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ', 'binary'), {
      filename: `e2e-session-${suffix}.wav`,
      contentType: 'audio/wav',
    });

    const uploadRes = await axios.post(`${baseUrl}/api/recordings/upload`, form, {
      headers: {
        ...form.getHeaders(),
        Authorization: `Bearer ${ownerToken}`,
      },
    });
    expect(uploadRes.status).toBe(201);
    const recordingId = uploadRes.data.data.id as string;
    createdIds.push(recordingId);

    const searchRes = await axios.get(
      `${baseUrl}/api/recordings?q=${encodeURIComponent(suffix)}`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.data.data).toHaveLength(1);

    const fetchRes = await axios.get(`${baseUrl}/api/recordings/${recordingId}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    expect(fetchRes.status).toBe(200);
    expect(fetchRes.data.data.id).toBe(recordingId);

    const addMomentRes = await axios.post(
      `${baseUrl}/api/recordings/${recordingId}/key-moments`,
      { time: '00:12', label: 'Architecture sign-off' },
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    expect(addMomentRes.status).toBe(200);
    expect(addMomentRes.data.data.keyMoments).toHaveLength(1);

    const removeMomentRes = await axios.delete(
      `${baseUrl}/api/recordings/${recordingId}/key-moments`,
      {
        data: { time: '00:12' },
        headers: { Authorization: `Bearer ${ownerToken}` },
      }
    );
    expect(removeMomentRes.status).toBe(200);
    expect(removeMomentRes.data.data.keyMoments).toEqual([]);

    const transcribeRes = await axios.post(
      `${baseUrl}/api/recordings/${recordingId}/transcribe`,
      {},
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    expect(transcribeRes.status).toBe(200);
    expect(transcribeRes.data.data.transcription.length).toBeGreaterThan(0);

    const summaryRes = await axios.post(
      `${baseUrl}/api/recordings/${recordingId}/summary`,
      {},
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.data.data.summary.length).toBeGreaterThan(0);

    const forbiddenRes = await axios.get(`${baseUrl}/api/recordings/${recordingId}`, {
      headers: { Authorization: `Bearer ${otherToken}` },
      validateStatus: () => true,
    });
    expect(forbiddenRes.status).toBe(403);

    const deleteRes = await axios.delete(`${baseUrl}/api/recordings/${recordingId}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    expect(deleteRes.status).toBe(200);

    const afterDeleteRes = await axios.get(`${baseUrl}/api/recordings/${recordingId}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
      validateStatus: () => true,
    });
    expect(afterDeleteRes.status).toBe(404);
  });

  it('revokes session tokens immediately on POST /auth/logout', async () => {
    const shortLivedUser = `logout-${suffix}`;
    const token = generateSessionToken(
      `g-${shortLivedUser}`,
      shortLivedUser,
      `${shortLivedUser}@example.com`
    );

    const preLogout = await axios.get(`${baseUrl}/api/recordings`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(preLogout.status).toBe(200);

    const logoutRes = await axios.post(
      `${baseUrl}/auth/logout`,
      {},
      { headers: { Authorization: `Bearer ${token}` } }
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.data.success).toBe(true);

    const postLogout = await axios.get(`${baseUrl}/api/recordings`, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true,
    });
    expect(postLogout.status).toBe(401);
    expect(postLogout.data.code).toBe('TOKEN_REVOKED');
  });
});
