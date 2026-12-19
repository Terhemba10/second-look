import { existsSync, readFileSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { buildApp } from './runtime.js';

if (existsSync('.env')) process.loadEnvFile('.env');

// In development the website owns PORT and the API stays on 8787, which the proxy expects.
const port = process.argv.includes('--dev') ? 8787 : Number(process.env.PORT || 8787);
const root = new Hono();
root.route('/', await buildApp());

// In production this one process also serves the built website.
if (existsSync('dist/index.html')) {
  root.use('*', serveStatic({ root: './dist' }));
  root.get('*', (c) => c.html(readFileSync('dist/index.html', 'utf8')));
}

serve({ fetch: root.fetch, port }, () => console.log(`Second Look server on http://localhost:${port}`));
