import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  // The dev server forwards /api to Express, so cookies stay same-origin.
  const proxy = { '/api': env.VITE_PROXY_TARGET || 'http://localhost:4000' };
  return { plugins: [react()], server: { port: 5173, strictPort: true, proxy } };
});
