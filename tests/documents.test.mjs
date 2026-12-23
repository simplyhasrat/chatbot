import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

let vite, readDocument;
before(async () => {
  const worker = pathToFileURL(import.meta.resolve('pdfjs-dist/build/pdf.worker.min.mjs').replace(/^file:\/\//, '')).href;
  vite = await createServer({
    configFile: false, logLevel: 'silent', appType: 'custom',
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{
      name: 'test-pdf-worker-url',
      enforce: 'pre',
      resolveId(source) { if (source === 'pdfjs-dist/build/pdf.worker.min.mjs?url') return '\0test-worker-url'; },
      load(source) { if (source === '\0test-worker-url') return `export default ${JSON.stringify(worker)}`; }
    }]
  });
  ({ readDocument } = await vite.ssrLoadModule('/src/rag/documents.ts'));
});
after(async () => { await vite?.close(); });

test('extracts and chunks text documents', async () => {
  const doc = await readDocument(new File(['Audit logs are retained for 90 days.'], 'audit.txt'));
  assert.match(doc.passages[0].text, /90 days/);
  assert.equal(doc.passages[0].location, 'Document text');
});
test('extracts Word document text', async () => {
  const bytes = await readFile(new URL('./fixtures/audit.docx', import.meta.url));
  const doc = await readDocument(new File([bytes], 'audit.docx'));
  assert.match(doc.passages[0].text, /90 days/);
});
test('extracts PDF text with page references', async () => {
  const bytes = await readFile(new URL('./fixtures/audit.pdf', import.meta.url));
  const doc = await readDocument(new File([bytes], 'audit.pdf'));
  assert.match(doc.passages[0].text, /90 days/);
  assert.equal(doc.passages[0].location, 'Page 1');
});
test('rejects unsupported and empty documents', async () => {
  await assert.rejects(readDocument(new File(['hello'], 'file.exe')), /Choose a PDF/);
  await assert.rejects(readDocument(new File(['  '], 'empty.md')), /No readable text/);
});
