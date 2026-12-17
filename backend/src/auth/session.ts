import crypto from 'node:crypto';
import { config } from '../config/env.js';
import { getDb } from '../db/database.js';

export const SESSION_COOKIE_NAME = 'dauria_admin_session';

function hashToken(rawToken: string): string {
  return crypto
    .createHmac('sha256', config.sessionSecret)
    .update(rawToken)
    .digest('hex');
}

export function purgeExpiredSessions(): void {
  const db = getDb();
  db.prepare(`DELETE FROM admin_sessions WHERE expires_at <= datetime('now')`).run();
}

export function createSession(username: string): { rawToken: string; expiresAt: Date } {
  purgeExpiredSessions();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + config.sessionTtlHours * 3600 * 1000);
  const expiresIso = expiresAt.toISOString().replace('T', ' ').slice(0, 19);

  const db = getDb();
  db.prepare(
    `INSERT INTO admin_sessions (token_hash, username, expires_at) VALUES (?, ?, ?)`
  ).run(tokenHash, username, expiresIso);

  return { rawToken, expiresAt };
}

export function verifySession(rawToken: string | undefined): { username: string } | null {
  if (!rawToken || typeof rawToken !== 'string') {
    return null;
  }

  const tokenHash = hashToken(rawToken);
  const db = getDb();
  const row = db
    .prepare(
      `SELECT username, expires_at FROM admin_sessions WHERE token_hash = ? AND expires_at > datetime('now')`
    )
    .get(tokenHash) as { username: string; expires_at: string } | undefined;

  if (!row) {
    return null;
  }
  return { username: row.username };
}

export function revokeSession(rawToken: string | undefined): void {
  if (!rawToken) return;
  const tokenHash = hashToken(rawToken);
  const db = getDb();
  db.prepare(`DELETE FROM admin_sessions WHERE token_hash = ?`).run(tokenHash);
}
