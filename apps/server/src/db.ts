import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const DB_PATH = resolve(process.env.SIMUOS_DB ?? 'data/simuos.db');
mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name  TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS environments (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  os_id       TEXT NOT NULL,
  slot        INTEGER NOT NULL DEFAULT 0,
  name        TEXT NOT NULL,
  settings    TEXT NOT NULL DEFAULT '{}',
  session     TEXT NOT NULL DEFAULT '{}',
  initialized INTEGER NOT NULL DEFAULT 0,
  bytes_used  INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  last_used   INTEGER NOT NULL,
  UNIQUE (user_id, os_id, slot)
);

CREATE TABLE IF NOT EXISTS nodes (
  env_id    TEXT NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
  id        TEXT NOT NULL,
  parent_id TEXT,
  name      TEXT NOT NULL,
  kind      TEXT NOT NULL,
  content   TEXT,
  meta      TEXT NOT NULL DEFAULT '{}',
  created   INTEGER NOT NULL,
  modified  INTEGER NOT NULL,
  PRIMARY KEY (env_id, id)
);
CREATE INDEX IF NOT EXISTS nodes_parent ON nodes(env_id, parent_id);
`);

export function tx<T>(fn: () => T): T {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
