import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRagHandler } from './rag-api.mjs';

const root = fileURLToPath(new URL('../dist/', import.meta.url)).replace(/\/$/, '');
const handler = createRagHandler();
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  void handler(req, res, () => {
    void (async () => {
      try {
        if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
        const pathname = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
        let path = resolve(root, '.' + pathname);
        if (path !== root && !path.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
        let status = 200;
        if (path === root || pathname === '/index.html') {
          path = resolve(root, 'index.html');
        } else {
          try {
            if (!(await stat(path)).isFile()) throw new Error('Not a file');
          } catch {
            const acceptsHtml = (req.headers.accept || '').includes('text/html');
            if (!acceptsHtml && extname(path)) { res.writeHead(404); res.end(); return; }
            path = resolve(root, 'index.html');
            status = 404;
          }
        }
        const content = await readFile(path);
        res.writeHead(status, { 'Content-Type': mime[extname(path)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
        res.end(req.method === 'HEAD' ? undefined : content);
      } catch { res.writeHead(404); res.end('Not found'); }
    })();
  });
});
const port = Number(process.env.PORT || 3000);
server.listen(port, '127.0.0.1', () => console.log(`Sage is running at http://127.0.0.1:${port}`));
