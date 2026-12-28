import test from 'node:test';
import assert from 'node:assert/strict';
import { makeChunks, summarizeChunks } from '../server/local-summary.mjs';

test('splits long passages without losing text', () => {
  const text = 'x'.repeat(13000);
  const chunks = makeChunks([{ id: 'p', location: 'Page 1', text }]);
  assert.equal(chunks.length, 3);
  assert.equal(chunks.flat().map(p => p.text).join(''), text);
});

test('summarizes every chunk and combines summaries', async () => {
  const original = globalThis.fetch;
  const events = [];
  globalThis.fetch = async (_url, options) => {
    const payload = JSON.parse(options.body);
    const items = JSON.parse(payload.prompt);
    return Response.json({ response: JSON.stringify({ text: 'Model summary', citations: items.map(p => p.id) }) });
  };
  try {
    const passages = [1, 2, 3].map(i => ({ id: 'p' + i, location: 'Page ' + i, text: String(i).repeat(5000) }));
    const result = await summarizeChunks(passages, 'Detailed', 'local-test', new AbortController().signal, e => events.push(e));
    assert.equal(result.sections.length, 3);
    assert.deepEqual(result.citations.sort(), ['p1', 'p2', 'p3']);
    assert.equal(result.failed.length, 0);
    assert.ok(events.some(e => e.stage === 'Combining summaries'));
  } finally { globalThis.fetch = original; }
});

test('reports failed chunks and stops on cancellation', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('Model offline'); };
  try {
    const passages = [{ id: 'p', location: 'Page 1', text: 'Example' }];
    const result = await summarizeChunks(passages, 'Short', 'local-test', new AbortController().signal, () => {});
    assert.deepEqual(result.failed[0].locations, ['Page 1']);
    const cancelled = AbortSignal.abort();
    await assert.rejects(summarizeChunks(passages, 'Short', 'local-test', cancelled, () => {}));
  } finally { globalThis.fetch = original; }
});
