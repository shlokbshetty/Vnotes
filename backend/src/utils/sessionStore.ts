/**
 * Session Store Utility
 * Persistent SQLite-backed session revocation tracking.
 * Allows immediate invalidation of sessions on logout across restarts.
 */

import { getDb } from '../db/database';
import { RevokedSessionEntry } from '../types/auth';
import { logger } from './logger';

interface RevokedSessionRow {
  token_id: string;
  user_id: string;
  expires_at: string;
  revoked_at: string;
}

/**
 * Add a token to the persistent revocation list.
 */
export function revokeSession(tokenIdentifier: string, userId: string, expiresAt?: string): void {
  try {
    const db = getDb();
    const safeExpiresAt = expiresAt || new Date(Date.now() + 86400 * 1000).toISOString();
    const revokedAt = new Date().toISOString();

    db.prepare(
      `INSERT OR REPLACE INTO revoked_sessions (token_id, user_id, expires_at, revoked_at)
       VALUES (?, ?, ?, ?)`
    ).run(tokenIdentifier, userId, safeExpiresAt, revokedAt);

    logger.info('Session revoked', { userId, tokenIdentifier });
  } catch (error) {
    logger.error('Failed to revoke session', { error });
    throw new Error('Session revocation failed', { cause: error });
  }
}

/**
 * Check if a token has been revoked.
 */
export function isSessionRevoked(tokenIdentifier: string): boolean {
  const db = getDb();
  const row = db
    .prepare('SELECT token_id FROM revoked_sessions WHERE token_id = ?')
    .get(tokenIdentifier);
  return row !== undefined;
}

/**
 * Get revocation details for a token.
 */
export function getRevocationDetails(tokenIdentifier: string): RevokedSessionEntry | undefined {
  const db = getDb();
  const row = db
    .prepare(
      'SELECT token_id, user_id, expires_at, revoked_at FROM revoked_sessions WHERE token_id = ?'
    )
    .get(tokenIdentifier) as RevokedSessionRow | undefined;

  if (!row) {
    return undefined;
  }

  return {
    revoked_at: row.revoked_at,
    user_id: row.user_id,
    expires_at: row.expires_at,
  };
}

/**
 * Remove a token from the revocation list.
 */
export function removeRevokedSession(tokenIdentifier: string): void {
  const db = getDb();
  db.prepare('DELETE FROM revoked_sessions WHERE token_id = ?').run(tokenIdentifier);
  logger.debug('Revoked session removed from store', { tokenIdentifier });
}

/**
 * Clean up expired revoked sessions.
 */
export function cleanupExpiredRevocations(): number {
  const db = getDb();
  const now = new Date();
  const rows = db.prepare('SELECT token_id, expires_at FROM revoked_sessions').all() as Array<{
    token_id: string;
    expires_at: string;
  }>;

  let cleanedCount = 0;
  const delStmt = db.prepare('DELETE FROM revoked_sessions WHERE token_id = ?');

  for (const row of rows) {
    if (new Date(row.expires_at) < now) {
      delStmt.run(row.token_id);
      cleanedCount++;
    }
  }

  if (cleanedCount > 0) {
    logger.info('Cleaned up expired revoked sessions', { count: cleanedCount });
  }

  return cleanedCount;
}

/**
 * Get current count of revoked sessions in store.
 */
export function getStoreSize(): number {
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) AS cnt FROM revoked_sessions').get() as { cnt: number };
  return row?.cnt ?? 0;
}

/**
 * Clear all revoked sessions (for testing or manual maintenance).
 */
export function clearAllSessions(): void {
  const db = getDb();
  const count = getStoreSize();
  db.prepare('DELETE FROM revoked_sessions').run();
  logger.warn('All revoked sessions cleared', { count });
}

/**
 * Get all revoked sessions.
 */
export function getAllRevokedSessions(): Array<{ tokenId: string; details: RevokedSessionEntry }> {
  const db = getDb();
  const rows = db
    .prepare('SELECT token_id, user_id, expires_at, revoked_at FROM revoked_sessions')
    .all() as unknown as RevokedSessionRow[];

  return rows.map((row) => ({
    tokenId: row.token_id,
    details: {
      revoked_at: row.revoked_at,
      user_id: row.user_id,
      expires_at: row.expires_at,
    },
  }));
}

/**
 * Start periodic cleanup of expired sessions.
 */
export function startPeriodicCleanup(intervalMs: number = 3600000): NodeJS.Timer {
  logger.info('Starting periodic session cleanup', { intervalMs });

  return setInterval(() => {
    const cleaned = cleanupExpiredRevocations();
    logger.debug('Periodic cleanup executed', { sessionsRemoved: cleaned });
  }, intervalMs);
}
