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
        if (path === root || !extname(path)) path = resolve(root, 'index.html');
        if (!(await stat(path)).isFile()) throw new Error('Not a file');
        const content = await readFile(path);
        res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
        res.end(req.method === 'HEAD' ? undefined : content);
      } catch { res.writeHead(404); res.end('Not found'); }
    })();
  });
});
const port = Number(process.env.PORT || 3000);
server.listen(port, '127.0.0.1', () => console.log(`Sage is running at http://127.0.0.1:${port}`));
