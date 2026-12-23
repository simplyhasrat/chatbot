import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { createRagHandler } from './server/rag-api.mjs';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const handler = createRagHandler(env);
  return {
    plugins: [react(), {
      name: 'local-rag-api',
      configureServer(server) { server.middlewares.use(handler); },
      configurePreviewServer(server) { server.middlewares.use(handler); }
    }],
    server: { port: 3000, open: false, host: '127.0.0.1' }
  };
});
