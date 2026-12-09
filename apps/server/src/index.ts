import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { authRoutes, requireAuth, type AuthEnv } from './auth.js';
import { envRoutes } from './envs.js';

const app = new Hono<AuthEnv>();

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'Lỗi máy chủ' }, 500);
});

app.get('/api/health', (c) => c.json({ ok: true }));
app.route('/api/auth', authRoutes);
app.use('/api/envs/*', requireAuth);
app.use('/api/envs', requireAuth);
app.route('/api/envs', envRoutes);

// Serve the built web app (SPA fallback). Checked per request so a build made
// after the server started is picked up. Without a build (dev), send the
// visitor to the Vite dev server instead of a bare 404.
const webDist = resolve(process.env.SIMUOS_WEB_DIST ?? '../web/dist');
const webIndex = resolve(webDist, 'index.html');
const devUrl = process.env.SIMUOS_DEV_URL ?? 'http://localhost:5173';
const staticHandler = serveStatic({ root: webDist });

app.all('/api/*', (c) => c.json({ error: 'not found' }, 404));

app.use('/*', async (c, next) => {
  if (!existsSync(webIndex)) return next();
  return staticHandler(c, next);
});

app.get('*', (c) => {
  if (existsSync(webIndex)) return c.html(readFileSync(webIndex, 'utf8'));
  const target = devUrl + c.req.path;
  return c.html(
    `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${target}">` +
      `<title>SimuOS</title><body style="font-family:system-ui;padding:40px">` +
      `<p>Đây là cổng API của SimuOS. Giao diện ở <a href="${target}">${devUrl}</a>.</p>` +
      `<p>Chưa có bản build: chạy <code>pnpm --filter @simuos/web dev</code>, hoặc <code>pnpm build</code> rồi <code>pnpm start</code>.</p>`,
  );
});

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`SimuOS server listening on http://localhost:${info.port}`);
});
