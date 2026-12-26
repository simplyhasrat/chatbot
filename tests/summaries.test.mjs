import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let vite, summarizeSource, timestamp, isMediaFile;
before(async () => {
  vite = await createServer({ configFile: false, logLevel: 'silent', appType: 'custom', server: { middlewareMode: true, hmr: false } });
  ({ summarizeSource } = await vite.ssrLoadModule('/src/rag/summaries.ts'));
  ({ timestamp, isMediaFile } = await vite.ssrLoadModule('/src/rag/media.ts'));
});
after(async () => { await vite?.close(); });
test('summaries cover every source section and report unreadable pages', () => {
  const doc = { id: 'a', unreadable: ['Page 3'], passages: [
    { id: '1', location: 'Page 1', text: 'First section. More detail.' },
    { id: '2', location: 'Page 2', text: 'Second section. Another fact.' }
  ] };
  for (const kind of ['Short', 'Detailed', 'Key points', 'Chapters']) {
    const result = summarizeSource(doc, kind);
    assert.equal(result.sections.length, 2);
    assert.deepEqual(result.unreadable, ['Page 3']);
    assert.equal(result.sections[1].passageId, '2');
  }
});
test('formats media timestamps and recognizes supported formats', () => {
  assert.equal(timestamp(3661), '01:01:01');
  assert.equal(isMediaFile('interview.MOV'), true);
  assert.equal(isMediaFile('report.pdf'), false);
});
