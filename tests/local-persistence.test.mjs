import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let vite, loadDocuments, initialChats, initialActiveId, Storage, defaultSettings;
before(async () => {
  vite = await createServer({
    configFile: false, logLevel: 'silent', appType: 'custom',
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] }
  });
  ({ loadDocuments } = await vite.ssrLoadModule('/src/rag/documents.ts'));
  ({ initialChats, initialActiveId } = await vite.ssrLoadModule('/src/rag/chat-storage.ts'));
  ({ Storage, defaultSettings } = await vite.ssrLoadModule('/src/utils/storage.ts'));
});
after(async () => {
  await vite?.close();
  delete globalThis.indexedDB;
  delete globalThis.localStorage;
});

function installIndexedDB(records) {
  const database = {
    createObjectStore() {},
    close() {},
    transaction() {
      const transaction = {
        objectStore() {
          return {
            get(key) {
              const request = {};
              queueMicrotask(() => {
                request.result = records.get(key);
                request.onsuccess?.();
              });
              return request;
            }
          };
        }
      };
      setTimeout(() => transaction.oncomplete?.(), 0);
      return transaction;
    }
  };
  Object.defineProperty(globalThis, 'indexedDB', {
    configurable: true,
    value: {
      open() {
        const request = {};
        queueMicrotask(() => {
          request.result = database;
          request.onupgradeneeded?.();
          request.onsuccess?.();
        });
        return request;
      }
    }
  });
}

test('documents load only from the requested browser-storage owner key', async () => {
  const guestDocs = [{ id: 'guest-doc' }];
  const accountDocs = [{ id: 'account-a-doc' }];
  const legacyDocs = [{ id: 'legacy-doc' }];
  const records = new Map([
    ['documents:guest', guestDocs],
    ['documents:account-a', accountDocs],
    ['documents', legacyDocs]
  ]);
  installIndexedDB(records);

  assert.equal(await loadDocuments('account-b'), undefined);
  assert.equal(await loadDocuments('account-a'), accountDocs);
  assert.equal(await loadDocuments('guest'), guestDocs);
  assert.equal(records.get('documents'), legacyDocs);
});

test('chats and active conversation ids are never inherited from legacy global keys', () => {
  const accountChats = [{ id: 'account-a-chat', title: 'Private chat', turns: [] }];
  const values = new Map([
    ['documind-chats-v1', JSON.stringify([{ id: 'legacy-chat' }])],
    ['documind-active-v1', 'legacy-active'],
    ['documind-chats-v1:account-a', JSON.stringify(accountChats)],
    ['documind-active-v1:account-a', 'account-a-active']
  ]);
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };

  assert.deepEqual(initialChats('account-a'), accountChats);
  assert.equal(initialChats('account-b')[0].title, 'New conversation');
  assert.equal(initialActiveId('account-a'), 'account-a-active');
  assert.equal(initialActiveId('account-b'), '');
  assert.equal(values.get('documind-chats-v1'), JSON.stringify([{ id: 'legacy-chat' }]));
  assert.equal(values.get('documind-active-v1'), 'legacy-active');
});

test('legacy browser provider keys are removed from saved settings', () => {
  const values = new Map([['sage_chatbot_settings_v1', JSON.stringify({
    theme: 'dark', apiKey: 'legacy-provider-key', apiProvider: 'gemini'
  })]]);
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };

  const settings = Storage.getSettings();
  assert.equal(settings.theme, 'dark');
  assert.equal('apiKey' in settings, false);
  assert.equal('apiProvider' in settings, false);
  assert.deepEqual(JSON.parse(values.get('sage_chatbot_settings_v1')), { theme: 'dark' });

  Storage.saveSettings({ ...defaultSettings, apiKey: 'new-client-key' });
  assert.equal('apiKey' in JSON.parse(values.get('sage_chatbot_settings_v1')), false);
});
