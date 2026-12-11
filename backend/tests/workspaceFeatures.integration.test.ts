import { afterAll, describe, expect, it } from 'vitest';
import path from 'path';
import request from 'supertest';
import app from '../src/server';
import { config } from '../src/config/env';
import { getDb } from '../src/db/database';
import { generateSessionToken } from '../src/services/authService';
import { recordingService } from '../src/services/recordingService';

describe('Workspace Features API Integration Tests (PATCH, Filter, Folders, Share, Quotas, Feedback)', () => {
  const unique = `wf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const ownerId = `owner-${unique}`;
  const otherId = `other-${unique}`;
  const ownerToken = generateSessionToken(`g-${ownerId}`, ownerId, `${ownerId}@vnotes.test`);
  const otherToken = generateSessionToken(`g-${otherId}`, otherId, `${otherId}@vnotes.test`);
  const createdRecordingIds: string[] = [];
  const createdFeedbackIds: string[] = [];

  afterAll(() => {
    const uploadsDir = path.resolve(config.UPLOADS_DIR);
    for (const id of createdRecordingIds) {
      if (recordingService.getRecordingById(id)) {
        recordingService.deleteRecording(id, uploadsDir);
      }
    }
    const db = getDb();
    db.prepare('DELETE FROM folders WHERE user_id = ?').run(ownerId);
    for (const fbId of createdFeedbackIds) {
      db.prepare('DELETE FROM feedback WHERE id = ?').run(fbId);
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(ownerId);
  });

  it('supports folders CRUD, recording PATCH, search/filter/sort, share links, and feedback submission', async () => {
    const wavPayload = Buffer.from(
      'RIFF\x24\x00\x00\x00WAVEfmt \x10\x00\x00\x00data\x00\x00',
      'binary'
    );

    // Upload recording
    const upRes = await request(app)
      .post('/api/recordings/upload')
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', wavPayload, {
        filename: 'architecture-sync.wav',
        contentType: 'audio/wav',
      });
    expect(upRes.status).toBe(201);
    const recId = upRes.body.data.id as string;
    createdRecordingIds.push(recId);

    // Create folder
    const folderRes = await request(app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Engineering', color: 'violet' });
    expect(folderRes.status).toBe(201);
    const folderId = folderRes.body.data.id as string;

    // PATCH recording metadata (notes, tags, favorite, folder, duration)
    const patchRes = await request(app)
      .patch(`/api/recordings/${recId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        originalName: 'Q4 Architecture Review',
        notes: 'Decided to use SQLite locally with Postgres migration path.',
        tags: ['architecture', 'q4'],
        folderId,
        isFavorite: true,
        duration: 95,
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.originalName).toBe('Q4 Architecture Review');
    expect(patchRes.body.data.isFavorite).toBe(true);
    expect(patchRes.body.data.tags).toEqual(['architecture', 'q4']);
    expect(patchRes.body.data.folderId).toBe(folderId);

    // Non-owner cannot PATCH recording
    const forbiddenPatch = await request(app)
      .patch(`/api/recordings/${recId}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ notes: 'Hacked' });
    expect(forbiddenPatch.status).toBe(403);

    // Filter & sort recordings
    const favList = await request(app)
      .get(`/api/recordings?favorite=true&folderId=${folderId}&tag=architecture&sort=duration`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(favList.status).toBe(200);
    expect(favList.body.data).toHaveLength(1);
    expect(favList.body.data[0].id).toBe(recId);

    // Folder count check & deletion resets recording folderId
    const foldersList = await request(app)
      .get('/api/folders')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(foldersList.body.data[0].recordingCount).toBe(1);

    const delFolder = await request(app)
      .delete(`/api/folders/${folderId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(delFolder.status).toBe(200);

    const afterFolderDelete = await request(app)
      .get(`/api/recordings/${recId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(afterFolderDelete.body.data.folderId).toBeNull();

    // Share link create -> public view -> public media Range stream -> revoke -> 404
    const shareRes = await request(app)
      .post(`/api/recordings/${recId}/share`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ expiresInHours: 24 });
    expect(shareRes.status).toBe(201);
    const shareToken = shareRes.body.data.token as string;

    const publicView = await request(app).get(`/api/share/${shareToken}`);
    expect(publicView.status).toBe(200);
    expect(publicView.body.data.originalName).toBe('Q4 Architecture Review');
    expect(publicView.body.data.user_id).toBeUndefined();

    const publicRange = await request(app)
      .get(`/api/share/${shareToken}/media`)
      .set('Range', 'bytes=0-3');
    expect(publicRange.status).toBe(206);
    expect(Buffer.from(publicRange.body).toString('ascii')).toBe('RIFF');

    const revokeRes = await request(app)
      .delete(`/api/recordings/${recId}/share/${shareToken}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(revokeRes.status).toBe(200);

    const revokedView = await request(app).get(`/api/share/${shareToken}`);
    expect(revokedView.status).toBe(404);

    // Feedback submission
    const badFb = await request(app).post('/api/feedback').send({ category: 'bug', message: 'hi' });
    expect(badFb.status).toBe(400);

    const fbRes = await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        category: 'feature',
        message: 'Add keyboard shortcuts cheat sheet in editor!',
        pageUrl: '/library',
      });
    expect(fbRes.status).toBe(201);
    createdFeedbackIds.push(fbRes.body.data.id as string);
  });
});
