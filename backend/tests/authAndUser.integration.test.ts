import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/server';
import { getDb } from '../src/db/database';

describe('Email/Password Auth, Cookie Sessions, and User Account Integration Tests', () => {
  const unique = `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const email = `${unique}@vnotes.test`;
  const initialPassword = 'Password123!';
  const updatedPassword = 'NewPassword456!';
  const createdUserIds: string[] = [];

  afterAll(() => {
    const db = getDb();
    for (const uid of createdUserIds) {
      db.prepare('DELETE FROM users WHERE id = ?').run(uid);
    }
  });

  it('supports email registration, duplicate rejection, HttpOnly cookie login, profile update, usage, export, password reset, and account deletion', async () => {
    // 1. Register
    const regRes = await request(app).post('/auth/register').send({
      email,
      password: initialPassword,
      name: 'Alice Notes',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.success).toBe(true);
    expect(regRes.body.sessionToken).toBeTruthy();
    expect(regRes.body.user.email).toBe(email);
    const userId = regRes.body.user.user_id as string;
    createdUserIds.push(userId);

    const regCookies = regRes.headers['set-cookie'];
    expect(regCookies).toBeDefined();
    expect(String(regCookies)).toContain('vnotes_session=');
    expect(String(regCookies)).toContain('HttpOnly');

    // 2. Duplicate registration returns 409
    const dupRes = await request(app).post('/auth/register').send({
      email,
      password: initialPassword,
      name: 'Duplicate',
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('EMAIL_ALREADY_EXISTS');

    // 3. Wrong password returns 401
    const badLogin = await request(app).post('/auth/login').send({
      email,
      password: 'WrongPassword!',
    });
    expect(badLogin.status).toBe(401);

    // 4. Login sets session cookie and grants access without Bearer header
    const loginRes = await request(app).post('/auth/login').send({
      email,
      password: initialPassword,
    });
    expect(loginRes.status).toBe(200);
    const cookieHeader = loginRes.headers['set-cookie'][0].split(';')[0];

    const profileRes = await request(app).get('/api/user/profile').set('Cookie', [cookieHeader]);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.user.name).toBe('Alice Notes');
    expect(profileRes.body.user.plan).toBe('free');

    // 5. Update profile & preferences
    const patchRes = await request(app)
      .patch('/api/user/profile')
      .set('Cookie', [cookieHeader])
      .send({
        name: 'Alice Updated',
        onboarding_completed: true,
        preferences: { theme: 'light', defaultPlaybackSpeed: 1.5 },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.user.name).toBe('Alice Updated');
    expect(patchRes.body.user.onboarding_completed).toBe(true);
    expect(patchRes.body.user.preferences.defaultPlaybackSpeed).toBe(1.5);

    // 6. Usage stats & full JSON export
    const usageRes = await request(app).get('/api/user/usage').set('Cookie', [cookieHeader]);
    expect(usageRes.status).toBe(200);
    expect(usageRes.body.data.plan).toBe('free');
    expect(usageRes.body.data.limits.maxMonthlyMinutes).toBe(60);

    const exportRes = await request(app).get('/api/user/export').set('Cookie', [cookieHeader]);
    expect(exportRes.status).toBe(200);
    const exported = JSON.parse(exportRes.text);
    expect(exported.profile.email).toBe(email);

    // 7. Forgot & reset password flow
    const forgotRes = await request(app).post('/auth/forgot-password').send({ email });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.devResetToken).toBeTruthy();

    const resetRes = await request(app).post('/auth/reset-password').send({
      token: forgotRes.body.devResetToken,
      password: updatedPassword,
    });
    expect(resetRes.status).toBe(200);

    // Reusing reset token fails cleanly
    const reuseRes = await request(app).post('/auth/reset-password').send({
      token: forgotRes.body.devResetToken,
      password: 'AnotherPassword1!',
    });
    expect(reuseRes.status).toBe(400);

    // New password logs in cleanly
    const relogin = await request(app).post('/auth/login').send({
      email,
      password: updatedPassword,
    });
    expect(relogin.status).toBe(200);
    const freshCookie = relogin.headers['set-cookie'][0].split(';')[0];

    // 8. Account deletion cleans user & revokes session
    const deleteRes = await request(app).delete('/api/user/account').set('Cookie', [freshCookie]);
    expect(deleteRes.status).toBe(200);

    const postDeleteProfile = await request(app)
      .get('/api/user/profile')
      .set('Cookie', [freshCookie]);
    expect(postDeleteProfile.status).toBe(401);
  });
});
