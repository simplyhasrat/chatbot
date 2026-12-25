import { defineConfig, loadEnv, type Connect, type ViteDevServer, type PreviewServer } from 'vite';
import react from '@vitejs/plugin-react';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createRagHandler } from './server/rag-api.mjs';

function notFoundPages(server: ViteDevServer | PreviewServer, dev: boolean): Connect.NextHandleFunction {
  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const path = (req.url || '/').split('?')[0];
    if (path === '/' || path === '/index.html' || path.startsWith('/api/') ||
        path.startsWith('/@') || path.startsWith('/src/') || path.startsWith('/node_modules/') ||
        path.startsWith('/assets/')) return next();
    const acceptsHtml = (req.headers.accept || '').includes('text/html');
    if (!acceptsHtml && extname(path)) return next();
    void (async () => {
      try {
        const html = await readFile(resolve(process.cwd(), dev ? 'index.html' : 'dist/index.html'), 'utf8');
        const page = dev ? await (server as ViteDevServer).transformIndexHtml(req.url || path, html) : html;
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(req.method === 'HEAD' ? undefined : page);
      } catch { next(); }
    })();
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const handler = createRagHandler(env);
  return {
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || ''),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(env.VITE_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '')
    },
    plugins: [react(), {
      name: 'local-rag-api',
      configureServer(server) {
        server.middlewares.use(handler);
        server.middlewares.use(notFoundPages(server, true));
      },
      configurePreviewServer(server) {
        server.middlewares.use(handler);
        server.middlewares.use(notFoundPages(server, false));
      }
    }],
    server: { port: 3000, open: false, host: '127.0.0.1' }
  };
});
