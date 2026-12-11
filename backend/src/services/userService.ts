/**
 * User & Plan Management Service
 * Handles email/password accounts, Google OAuth user upsert, password resets, preferences, and plan limits.
 */

import crypto from 'crypto';
import { getDb } from '../db/database';
import { hashPassword, hashToken, verifyPassword } from '../utils/password';
import { logger } from '../utils/logger';

export type PlanTier = 'free' | 'pro' | 'enterprise';

export interface PlanLimits {
  maxRecordings: number | null;
  maxStorageBytes: number | null;
  maxMonthlyMinutes: number | null;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: {
    maxRecordings: 50,
    maxStorageBytes: 1024 * 1024 * 1024, // 1 GB
    maxMonthlyMinutes: 60,
  },
  pro: {
    maxRecordings: null,
    maxStorageBytes: 100 * 1024 * 1024 * 1024, // 100 GB
    maxMonthlyMinutes: null,
  },
  enterprise: {
    maxRecordings: null,
    maxStorageBytes: null,
    maxMonthlyMinutes: null,
  },
};

export interface UserPreferences {
  theme?: 'light' | 'dark' | 'system';
  defaultLanguage?: string;
  autoTranscribe?: boolean;
  defaultPlaybackSpeed?: number;
}

export interface PersistedUser {
  user_id: string;
  email: string;
  name: string;
  profile_picture_url: string | null;
  google_id?: string | null;
  plan: PlanTier;
  onboarding_completed: boolean;
  preferences: UserPreferences;
  account_created_timestamp: string;
  last_login_timestamp: string;
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string | null;
  google_id: string | null;
  name: string;
  profile_picture_url: string | null;
  plan: string;
  onboarding_completed: number;
  preferences_json: string;
  created_at: string;
  last_login_at: string;
}

function normalizePlan(plan: string | null | undefined): PlanTier {
  if (plan === 'pro' || plan === 'enterprise') {
    return plan;
  }
  return 'free';
}

function parsePreferences(raw: string | null | undefined): UserPreferences {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as UserPreferences;
  } catch {
    return {};
  }
}

function mapUserRow(row: UserRow): PersistedUser {
  return {
    user_id: row.id,
    email: row.email,
    name: row.name,
    profile_picture_url: row.profile_picture_url,
    google_id: row.google_id,
    plan: normalizePlan(row.plan),
    onboarding_completed: Boolean(row.onboarding_completed),
    preferences: parsePreferences(row.preferences_json),
    account_created_timestamp: row.created_at,
    last_login_timestamp: row.last_login_at,
  };
}

export class AuthConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthConflictError';
  }
}

export class InvalidCredentialsError extends Error {
  constructor(message = 'Invalid email or password') {
    super(message);
    this.name = 'InvalidCredentialsError';
  }
}

export function getUserById(userId: string): PersistedUser | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow | undefined;
  return row ? mapUserRow(row) : null;
}

export function getUserByEmail(email: string): PersistedUser | null {
  const normalized = email.trim().toLowerCase();
  const db = getDb();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(normalized) as
    UserRow | undefined;
  return row ? mapUserRow(row) : null;
}

export function createEmailUser(input: {
  email: string;
  password: string;
  name: string;
}): PersistedUser {
  const db = getDb();
  const normalizedEmail = input.email.trim().toLowerCase();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail) as
    { id: string } | undefined;

  if (existing) {
    throw new AuthConflictError('An account with this email already exists');
  }

  const id = `usr_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const passwordHash = hashPassword(input.password);

  db.prepare(
    `INSERT INTO users (
      id, email, password_hash, google_id, name, profile_picture_url,
      plan, onboarding_completed, preferences_json, created_at, last_login_at
    ) VALUES (?, ?, ?, NULL, ?, NULL, 'free', 0, '{}', ?, ?)`
  ).run(id, normalizedEmail, passwordHash, input.name.trim(), now, now);

  logger.info('Created email/password user account', { userId: id, email: normalizedEmail });
  return getUserById(id)!;
}

export function authenticateEmailUser(email: string, password: string): PersistedUser {
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail) as
    UserRow | undefined;

  if (!row || !row.password_hash || !verifyPassword(password, row.password_hash)) {
    throw new InvalidCredentialsError();
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now, row.id);
  return getUserById(row.id)!;
}

export function upsertGoogleUser(profile: {
  google_id: string;
  email: string;
  name: string;
  profile_picture_url?: string;
}): PersistedUser {
  const db = getDb();
  const normalizedEmail = profile.email.trim().toLowerCase();
  const now = new Date().toISOString();

  const existing = db
    .prepare('SELECT * FROM users WHERE google_id = ? OR email = ?')
    .get(profile.google_id, normalizedEmail) as UserRow | undefined;

  if (existing) {
    db.prepare(
      `UPDATE users SET
        google_id = COALESCE(google_id, ?),
        name = CASE WHEN name = '' THEN ? ELSE name END,
        profile_picture_url = COALESCE(?, profile_picture_url),
        last_login_at = ?
      WHERE id = ?`
    ).run(profile.google_id, profile.name, profile.profile_picture_url ?? null, now, existing.id);
    return getUserById(existing.id)!;
  }

  const userId = `user_${profile.google_id}`;
  db.prepare(
    `INSERT INTO users (
      id, email, password_hash, google_id, name, profile_picture_url,
      plan, onboarding_completed, preferences_json, created_at, last_login_at
    ) VALUES (?, ?, NULL, ?, ?, ?, 'free', 0, '{}', ?, ?)`
  ).run(
    userId,
    normalizedEmail,
    profile.google_id,
    profile.name || normalizedEmail.split('@')[0],
    profile.profile_picture_url ?? null,
    now,
    now
  );

  return getUserById(userId)!;
}

export function updateUserProfile(
  userId: string,
  fallbackEmail: string,
  patch: {
    name?: string;
    profile_picture_url?: string | null;
    onboarding_completed?: boolean;
    preferences?: UserPreferences;
  }
): PersistedUser {
  const db = getDb();
  const now = new Date().toISOString();
  let existing = getUserById(userId);

  if (!existing) {
    const cleanEmail = fallbackEmail.trim().toLowerCase();
    const derivedName = patch.name?.trim() || cleanEmail.split('@')[0] || 'VNotes User';
    db.prepare(
      `INSERT INTO users (
        id, email, password_hash, google_id, name, profile_picture_url,
        plan, onboarding_completed, preferences_json, created_at, last_login_at
      ) VALUES (?, ?, NULL, NULL, ?, ?, 'free', ?, ?, ?, ?)`
    ).run(
      userId,
      cleanEmail,
      derivedName,
      patch.profile_picture_url ?? null,
      patch.onboarding_completed ? 1 : 0,
      JSON.stringify(patch.preferences ?? {}),
      now,
      now
    );
    return getUserById(userId)!;
  }

  const mergedPrefs = patch.preferences
    ? { ...existing.preferences, ...patch.preferences }
    : existing.preferences;

  db.prepare(
    `UPDATE users SET
      name = ?,
      profile_picture_url = ?,
      onboarding_completed = ?,
      preferences_json = ?
    WHERE id = ?`
  ).run(
    patch.name !== undefined ? patch.name.trim() : existing.name,
    patch.profile_picture_url !== undefined
      ? patch.profile_picture_url
      : existing.profile_picture_url,
    patch.onboarding_completed !== undefined
      ? Number(patch.onboarding_completed)
      : Number(existing.onboarding_completed),
    JSON.stringify(mergedPrefs),
    userId
  );

  existing = getUserById(userId)!;
  return existing;
}

export function changePassword(userId: string, currentPassword: string, newPassword: string): void {
  const db = getDb();
  const row = db.prepare('SELECT id, password_hash FROM users WHERE id = ?').get(userId) as
    { id: string; password_hash: string | null } | undefined;

  if (!row) {
    throw new InvalidCredentialsError('Account not found');
  }

  if (row.password_hash && !verifyPassword(currentPassword, row.password_hash)) {
    throw new InvalidCredentialsError('Current password is incorrect');
  }

  const nextHash = hashPassword(newPassword);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(nextHash, userId);
}

export function createPasswordResetToken(
  email: string
): { token: string; user: PersistedUser } | null {
  const user = getUserByEmail(email);
  if (!user) {
    return null;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

  const db = getDb();
  db.prepare(
    `INSERT INTO password_resets (token_hash, user_id, expires_at, used_at, created_at)
     VALUES (?, ?, ?, NULL, ?)`
  ).run(tokenHash, user.user_id, expiresAt, now);

  return { token: rawToken, user };
}

export function consumePasswordResetToken(token: string, newPassword: string): boolean {
  const db = getDb();
  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      'SELECT token_hash, user_id, expires_at, used_at FROM password_resets WHERE token_hash = ?'
    )
    .get(tokenHash) as
    { token_hash: string; user_id: string; expires_at: string; used_at: string | null } | undefined;

  if (!row || row.used_at !== null || new Date(row.expires_at) <= new Date()) {
    return false;
  }

  const now = new Date().toISOString();
  const newHash = hashPassword(newPassword);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, row.user_id);
  db.prepare('UPDATE password_resets SET used_at = ? WHERE token_hash = ?').run(now, tokenHash);
  return true;
}

export function deleteUserAccount(userId: string): boolean {
  const db = getDb();
  db.prepare('DELETE FROM folders WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM share_links WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM revoked_sessions WHERE user_id = ?').run(userId);
  const result = db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  return Number(result.changes) > 0;
}
