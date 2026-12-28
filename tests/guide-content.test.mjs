import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
test('tour references existing guide targets', async () => {
  const guide = await readFile(new URL('../src/Guide.tsx', import.meta.url), 'utf8');
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const viewer = await readFile(new URL('../src/SourceViewer.tsx', import.meta.url), 'utf8');
  for (const match of guide.matchAll(/target: '([^']+)'/g)) {
    assert.ok((app + viewer).includes('data-guide="' + match[1] + '"'), match[1]);
  }
});
