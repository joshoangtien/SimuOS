import { Hono } from 'hono';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db, tx } from './db.js';
import type { AuthEnv } from './auth.js';

const SUPPORTED_OS = new Set(['win11', 'ubuntu', 'debian', 'mint']);
const QUOTA_BYTES = 64 * 1024 * 1024; // 64 MB per environment
const MAX_NODE_BYTES = 8 * 1024 * 1024;

interface EnvRow {
  id: string;
  os_id: string;
  slot: number;
  name: string;
  settings: string;
  session: string;
  initialized: number;
  bytes_used: number;
  created_at: number;
  last_used: number;
}

function envDto(r: EnvRow) {
  return {
    id: r.id,
    osId: r.os_id,
    slot: r.slot,
    name: r.name,
    initialized: !!r.initialized,
    bytesUsed: r.bytes_used,
    createdAt: r.created_at,
    lastUsed: r.last_used,
  };
}

const nodeSchema = z.object({
  id: z.string().min(1).max(64),
  parentId: z.string().max(64).nullable(),
  name: z.string().max(255), // root node has an empty name
  kind: z.enum(['dir', 'file']),
  content: z.string().max(MAX_NODE_BYTES).nullable().optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
  created: z.number(),
  modified: z.number(),
});

const syncSchema = z.object({
  ops: z
    .array(
      z.discriminatedUnion('op', [
        z.object({ op: z.literal('put'), node: nodeSchema }),
        z.object({ op: z.literal('del'), id: z.string() }),
      ]),
    )
    .max(5000),
  settings: z.record(z.string(), z.unknown()).optional(),
  session: z.record(z.string(), z.unknown()).optional(),
  initialized: z.boolean().optional(),
});

export const envRoutes = new Hono<AuthEnv>();

function ownEnv(userId: string, envId: string) {
  return db.prepare('SELECT * FROM environments WHERE id = ? AND user_id = ?').get(envId, userId) as
    | EnvRow
    | undefined;
}

envRoutes.get('/', (c) => {
  const rows = db
    .prepare('SELECT * FROM environments WHERE user_id = ? ORDER BY last_used DESC')
    .all(c.get('user').id) as unknown as EnvRow[];
  return c.json({ envs: rows.map(envDto) });
});

/** Get-or-create the environment for an OS (slot 0 by default). */
envRoutes.post('/', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { osId?: string; slot?: number; name?: string };
  const osId = String(body.osId ?? '');
  if (!SUPPORTED_OS.has(osId)) return c.json({ error: 'Hệ điều hành không được hỗ trợ' }, 400);
  const slot = Number.isInteger(body.slot) ? Number(body.slot) : 0;
  const user = c.get('user');
  let row = db
    .prepare('SELECT * FROM environments WHERE user_id = ? AND os_id = ? AND slot = ?')
    .get(user.id, osId, slot) as EnvRow | undefined;
  if (!row) {
    const now = Date.now();
    const id = randomUUID();
    db.prepare(
      `INSERT INTO environments (id, user_id, os_id, slot, name, created_at, last_used) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, user.id, osId, slot, body.name ?? osId, now, now);
    row = ownEnv(user.id, id)!;
  }
  return c.json({ env: envDto(row) });
});

envRoutes.get('/:id', (c) => {
  const user = c.get('user');
  const row = ownEnv(user.id, c.req.param('id'));
  if (!row) return c.json({ error: 'not found' }, 404);
  db.prepare('UPDATE environments SET last_used = ? WHERE id = ?').run(Date.now(), row.id);
  const nodes = (
    db
      .prepare(
        'SELECT id, parent_id AS parentId, name, kind, content, meta, created, modified FROM nodes WHERE env_id = ?',
      )
      .all(row.id) as Array<Record<string, unknown>>
  ).map((n) => ({ ...n, meta: JSON.parse(String(n.meta ?? '{}')) }));
  return c.json({
    env: envDto(row),
    settings: JSON.parse(row.settings),
    session: JSON.parse(row.session),
    nodes,
  });
});

envRoutes.post('/:id/sync', async (c) => {
  const user = c.get('user');
  const row = ownEnv(user.id, c.req.param('id'));
  if (!row) return c.json({ error: 'not found' }, 404);
  const parsed = syncSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return c.json({ error: `invalid payload: ${issue?.path.join('.')} ${issue?.message}` }, 400);
  }
  const { ops, settings, session, initialized } = parsed.data;

  const put = db.prepare(
    `INSERT INTO nodes (env_id, id, parent_id, name, kind, content, meta, created, modified)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(env_id, id) DO UPDATE SET parent_id = excluded.parent_id, name = excluded.name,
       kind = excluded.kind, content = excluded.content, meta = excluded.meta, modified = excluded.modified`,
  );
  const del = db.prepare('DELETE FROM nodes WHERE env_id = ? AND id = ?');

  try {
    const bytes = tx(() => {
      for (const o of ops) {
        if (o.op === 'put') {
          const n = o.node;
          put.run(
            row.id,
            n.id,
            n.parentId,
            n.name,
            n.kind,
            n.content ?? null,
            JSON.stringify(n.meta ?? {}),
            n.created,
            n.modified,
          );
        } else {
          del.run(row.id, o.id);
        }
      }
      const used = (
        db
          .prepare('SELECT COALESCE(SUM(LENGTH(content)), 0) AS b FROM nodes WHERE env_id = ?')
          .get(row.id) as { b: number }
      ).b;
      if (used > QUOTA_BYTES) throw new Error('quota');
      const sets: string[] = ['bytes_used = ?', 'last_used = ?'];
      const args: (string | number)[] = [used, Date.now()];
      if (settings) (sets.push('settings = ?'), args.push(JSON.stringify(settings)));
      if (session) (sets.push('session = ?'), args.push(JSON.stringify(session)));
      if (initialized !== undefined) (sets.push('initialized = ?'), args.push(initialized ? 1 : 0));
      db.prepare(`UPDATE environments SET ${sets.join(', ')} WHERE id = ?`).run(...args, row.id);
      return used;
    });
    return c.json({ ok: true, bytesUsed: bytes });
  } catch (e) {
    if ((e as Error).message === 'quota') return c.json({ error: 'Vượt quá dung lượng lưu trữ (64 MB)' }, 413);
    throw e;
  }
});

/** Factory reset of an environment. */
envRoutes.delete('/:id', (c) => {
  const user = c.get('user');
  const row = ownEnv(user.id, c.req.param('id'));
  if (!row) return c.json({ error: 'not found' }, 404);
  tx(() => {
    db.prepare('DELETE FROM nodes WHERE env_id = ?').run(row.id);
    db.prepare(
      `UPDATE environments SET settings = '{}', session = '{}', initialized = 0, bytes_used = 0 WHERE id = ?`,
    ).run(row.id);
  });
  return c.json({ ok: true });
});
