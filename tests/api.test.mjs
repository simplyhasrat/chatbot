import test from 'node:test';
import assert from 'node:assert/strict';
import { createRagHandler } from '../server/rag-api.mjs';

function response() {
  return { code: 0, body: '', writeHead(code) { this.code = code; }, end(body) { this.body = body; } };
}
test('reports local mode without exposing credentials', async () => {
  const res = response();
  await createRagHandler({})({ url: '/api/status', method: 'GET', headers: {} }, res, () => {});
  assert.equal(res.code, 200);
  assert.deepEqual(JSON.parse(res.body), { generated: false, model: null });
});
test('rejects generation without a configured key', async () => {
  const res = response();
  await createRagHandler({})({ url: '/api/answer', method: 'POST', headers: {} }, res, () => {});
  assert.equal(res.code, 503);
});
test('rejects cross-origin model requests', async () => {
  const res = response();
  await createRagHandler({ OPENAI_API_KEY: 'test' })({ url: '/api/answer', method: 'POST', headers: { origin: 'https://example.com', host: 'localhost:3000' } }, res, () => {});
  assert.equal(res.code, 403);
});
test('generates an answer from supplied excerpts without exposing the key', async (t) => {
  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Logs are retained for 90 days. [1]' } }] }) };
  });
  const body = JSON.stringify({ question: 'How long are logs retained?', sources: [{ name: 'Audit', text: 'Logs are retained for 90 days.' }], history: [] });
  const req = { url: '/api/answer', method: 'POST', headers: { host: 'localhost:3000', origin: 'http://localhost:3000' },
    async *[Symbol.asyncIterator]() { yield body; } };
  const res = response();
  await createRagHandler({ OPENAI_API_KEY: 'test-key' })(req, res, () => {});
  assert.equal(res.code, 200);
  assert.match(JSON.parse(res.body).answer, /\[1\]/);
  assert.equal(request.url, 'https://api.openai.com/v1/chat/completions');
  assert.match(request.options.body, /Logs are retained for 90 days/);
  assert.doesNotMatch(res.body, /test-key/);
});
