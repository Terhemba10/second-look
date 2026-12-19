import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Shown on every screen, so it is always clear which build is open. A deploy from the command line has
// no git folder on the server, so the commit is passed in with --build-env APP_COMMIT=…
function commit() {
  const given = process.env.APP_COMMIT || process.env.VERCEL_GIT_COMMIT_SHA;
  if (given) return given.slice(0, 7);
  try { return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'unknown'; }
}
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// index.html uses this for the share image address; empty means a relative link.
process.env.VITE_APP_URL ??= process.env.APP_URL ?? '';

export default defineConfig({
  plugins: [react()],
  define: { __BUILD__: JSON.stringify(`Version ${version} (${commit()})`) },
  server: { port: 5173, proxy: { '/api': 'http://localhost:8787' } },
});
