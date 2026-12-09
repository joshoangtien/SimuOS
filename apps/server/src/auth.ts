import { Hono, type Context, type Next } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { z } from 'zod';
import { db } from './db.js';

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const COOKIE = 'simuos_session';
const SESSION_TTL = 1000 * 60 * 60 * 24 * 30; // 30 days

export interface User {
  id: string;
  username: string;
  displayName: string;
}

export type AuthEnv = { Variables: { user: User } };

async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scryptAsync(pw, salt, 64);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

async function verifyPassword(pw: string, stored: string) {
  const [, saltB64, keyB64] = stored.split('$');
  if (!saltB64 || !keyB64) return false;
  const key = await scryptAsync(pw, Buffer.from(saltB64, 'base64'), 64);
  const expected = Buffer.from(keyB64, 'base64');
  return expected.length === key.length && timingSafeEqual(expected, key);
}

function createSession(c: Context, userId: string) {
  const token = randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    Date.now() + SESSION_TTL,
  );
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL / 1000,
  });
}

function userFromRequest(c: Context): User | null {
  const token = getCookie(c, COOKIE);
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.display_name AS displayName, s.expires_at AS expiresAt
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`,
    )
    .get(token) as (User & { expiresAt: number }) | undefined;
  if (!row || row.expiresAt < Date.now()) return null;
  return { id: row.id, username: row.username, displayName: row.displayName };
}

export async function requireAuth(c: Context<AuthEnv>, next: Next) {
  const user = userFromRequest(c);
  if (!user) return c.json({ error: 'unauthorized' }, 401);
  c.set('user', user);
  await next();
}

const credentials = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Tên đăng nhập tối thiểu 3 ký tự')
    .max(32)
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Tên đăng nhập chỉ gồm chữ, số, dấu . _ -'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự').max(200),
  displayName: z.string().trim().max(48).optional(),
});

export const authRoutes = new Hono();

authRoutes.post('/register', async (c) => {
  const parsed = credentials.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' }, 400);
  const { username, password, displayName } = parsed.data;
  const exists = db.prepare('SELECT 1 FROM users WHERE username = ?').get(username);
  if (exists) return c.json({ error: 'Tên đăng nhập đã tồn tại' }, 409);
  const id = randomUUID();
  db.prepare(
    'INSERT INTO users (id, username, display_name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(id, username, displayName || username, await hashPassword(password), Date.now());
  createSession(c, id);
  return c.json({ user: { id, username, displayName: displayName || username } });
});

authRoutes.post('/login', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { username?: string; password?: string };
  const row = db
    .prepare('SELECT id, username, display_name AS displayName, password_hash AS hash FROM users WHERE username = ?')
    .get(String(body.username ?? '').trim()) as (User & { hash: string }) | undefined;
  if (!row || !(await verifyPassword(String(body.password ?? ''), row.hash))) {
    return c.json({ error: 'Sai tên đăng nhập hoặc mật khẩu' }, 401);
  }
  createSession(c, row.id);
  return c.json({ user: { id: row.id, username: row.username, displayName: row.displayName } });
});

authRoutes.post('/logout', (c) => {
  const token = getCookie(c, COOKIE);
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  deleteCookie(c, COOKIE, { path: '/' });
  return c.json({ ok: true });
});

authRoutes.get('/me', (c) => {
  const user = userFromRequest(c);
  return c.json({ user });
});

// Periodic cleanup of expired sessions
setInterval(() => db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now()), 3600_000).unref();
