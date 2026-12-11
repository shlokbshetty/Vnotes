/**
 * SQLite Database Connection & Schema Migrations
 * Powered by Node's built-in node:sqlite (DatabaseSync).
 */

import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config/env';

let dbInstance: DatabaseSync | null = null;
let initializedPath: string | null = null;

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT,
  google_id TEXT UNIQUE,
  name TEXT NOT NULL,
  profile_picture_url TEXT,
  plan TEXT NOT NULL DEFAULT 'free',
  onboarding_completed INTEGER NOT NULL DEFAULT 0,
  preferences_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  last_login_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS revoked_sessions (
  token_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_revoked_sessions_expires_at
  ON revoked_sessions(expires_at);

CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS folders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'blue',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_folders_user_id ON folders(user_id);

CREATE TABLE IF NOT EXISTS recordings (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL,
  duration REAL NOT NULL DEFAULT 0,
  size INTEGER NOT NULL DEFAULT 0,
  type TEXT NOT NULL,
  is_video INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  transcription TEXT,
  summary TEXT,
  key_points_json TEXT,
  action_items_json TEXT,
  key_moments_json TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  folder_id TEXT,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_recordings_user_id ON recordings(user_id);
CREATE INDEX IF NOT EXISTS idx_recordings_folder_id ON recordings(folder_id);
CREATE INDEX IF NOT EXISTS idx_recordings_created_at ON recordings(created_at);

CREATE TABLE IF NOT EXISTS share_links (
  token TEXT PRIMARY KEY,
  recording_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  expires_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (recording_id) REFERENCES recordings(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_share_links_recording_id ON share_links(recording_id);

CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  page_url TEXT,
  created_at TEXT NOT NULL
);
`;

function resolveDbPath(rawPath: string): string {
  if (rawPath === ':memory:') {
    return rawPath;
  }
  return path.isAbsolute(rawPath) ? rawPath : path.resolve(__dirname, '../../', rawPath);
}

/**
 * Returns the singleton DatabaseSync instance, initializing schema and WAL pragmas on first access.
 */
export function getDb(customPath?: string): DatabaseSync {
  const targetPath = resolveDbPath(customPath ?? config.DATABASE_PATH);

  if (dbInstance && initializedPath === targetPath) {
    return dbInstance;
  }

  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // Ignore close error when switching paths
    }
    dbInstance = null;
  }

  if (targetPath !== ':memory:' && typeof fs.mkdirSync === 'function') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  if (targetPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA_SQL);

  dbInstance = db;
  initializedPath = targetPath;
  return dbInstance;
}

/**
 * Lightweight database health probe executing a simple read query.
 */
export function isDatabaseHealthy(): boolean {
  try {
    const db = getDb();
    const row = db.prepare('SELECT 1 AS ok').get() as { ok?: number } | undefined;
    return row?.ok === 1;
  } catch {
    return false;
  }
}

/**
 * Closes the active SQLite connection (used in tests or graceful shutdown).
 */
export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    initializedPath = null;
  }
}
