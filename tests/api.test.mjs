import test from 'node:test';
import assert from 'node:assert/strict';
import { createRagHandler } from '../server/rag-api.mjs';

function response() {
  return { code: 0, body: '', writeHead(code) { this.code = code; }, end(body) { this.body = body; } };
}
const authEnv = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://sage-test.supabase.co',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key'
};
const authHeaders = { authorization: 'Bearer valid-user-token' };
const authUserId = '11111111-1111-1111-1111-111111111111';
function mockAuth(t, nextFetch = async () => { throw new Error('Unexpected request'); }) {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url) === `${authEnv.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/user`) {
      assert.equal(options.headers.apikey, authEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
      assert.equal(options.headers.Authorization, authHeaders.authorization);
      return { ok: true, status: 200, json: async () => ({ id: authUserId }) };
    }
    return nextFetch(url, options);
  });
}
test('rejects API requests without a Supabase session', async () => {
  const res = response();
  await createRagHandler(authEnv)({ url: '/api/status', method: 'GET', headers: {} }, res, () => {});
  assert.equal(res.code, 401);
});
test('fails closed when Supabase server configuration is missing', async () => {
  const res = response();
  await createRagHandler({})({ url: '/api/status', method: 'GET', headers: authHeaders }, res, () => {});
  assert.equal(res.code, 503);
});
test('rejects expired or invalid Supabase access tokens', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 401 }));
  const res = response();
  await createRagHandler(authEnv)({ url: '/api/status', method: 'GET', headers: authHeaders }, res, () => {});
  assert.equal(res.code, 401);
});
test('reports local mode without exposing credentials to an authenticated user', async (t) => {
  mockAuth(t);
  const res = response();
  const req = { url: '/api/status', method: 'GET', headers: authHeaders };
  await createRagHandler(authEnv)(req, res, () => {});
  assert.equal(res.code, 200);
  assert.deepEqual(JSON.parse(res.body), { generated: false, model: null, provider: null });
  assert.deepEqual(req.auth, { userId: authUserId });
});
test('fails closed when the auth response has no user identity', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, status: 200, json: async () => ({}) }));
  const res = response();
  await createRagHandler(authEnv)({ url: '/api/status', method: 'GET', headers: authHeaders }, res, () => {});
  assert.equal(res.code, 503);
});
test('rejects generation without a configured key', async (t) => {
  mockAuth(t);
  const res = response();
  await createRagHandler(authEnv)({ url: '/api/answer', method: 'POST', headers: authHeaders }, res, () => {});
  assert.equal(res.code, 503);
});
test('rejects cross-origin model requests', async (t) => {
  const res = response();
  await createRagHandler({ ...authEnv, OPENAI_API_KEY: 'test' })({ url: '/api/answer', method: 'POST',
    headers: { origin: 'https://example.com', host: 'localhost:3000' } }, res, () => {});
  assert.equal(res.code, 403);
});
test('generates an answer from supplied excerpts without exposing the key', async (t) => {
  let request;
  mockAuth(t, async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Logs are retained for 90 days. [1]' } }] }) };
  });
  const body = JSON.stringify({ question: 'How long are logs retained?', sources: [{ name: 'Audit', text: 'Logs are retained for 90 days.' }], history: [] });
  const req = { url: '/api/answer', method: 'POST', headers: { ...authHeaders, host: 'localhost:3000', origin: 'http://localhost:3000' },
    async *[Symbol.asyncIterator]() { yield body; } };
  const res = response();
  await createRagHandler({ ...authEnv, OPENAI_API_KEY: 'test-key' })(req, res, () => {});
  assert.equal(res.code, 200);
  assert.match(JSON.parse(res.body).answer, /\[1\]/);
  assert.equal(request.url, 'https://api.openai.com/v1/chat/completions');
  assert.match(request.options.body, /Logs are retained for 90 days/);
  assert.doesNotMatch(res.body, /test-key/);
});
test('uses DeepSeek when its key is configured', async (t) => {
  let request;
  mockAuth(t, async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Answer [1]' } }] }) };
  });
  const handler = createRagHandler({ ...authEnv, DEEPSEEK_API_KEY: 'deepseek-test' });
  const status = response();
  await handler({ url: '/api/status', method: 'GET', headers: authHeaders }, status, () => {});
  assert.deepEqual(JSON.parse(status.body), { generated: true, model: 'deepseek-flash', provider: 'deepseek' });
  const req = { url: '/api/answer', method: 'POST', headers: authHeaders, async *[Symbol.asyncIterator]() {
    yield JSON.stringify({ question: 'What?', sources: [{ name: 'Doc', text: 'Answer' }] });
  } };
  const res = response();
  await handler(req, res, () => {});
  assert.equal(res.code, 200);
  assert.equal(request.url, 'https://api.deepseek.com/chat/completions');
  assert.equal(request.options.headers.Authorization, 'Bearer deepseek-test');
  assert.equal(JSON.parse(request.options.body).model, 'deepseek-flash');
});
test('honors explicit provider selection when both keys exist', async (t) => {
  mockAuth(t);
  const res = response();
  await createRagHandler({ ...authEnv, AI_PROVIDER: 'deepseek', OPENAI_API_KEY: 'a', DEEPSEEK_API_KEY: 'b', DEEPSEEK_MODEL: 'custom' })(
    { url: '/api/status', method: 'GET', headers: authHeaders }, res, () => {});
  assert.deepEqual(JSON.parse(res.body), { generated: true, model: 'custom', provider: 'deepseek' });
});
