import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// index.html uses this for the share image address; empty means a relative link.
process.env.VITE_APP_URL ??= process.env.APP_URL ?? '';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:8787' } },
});
