import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../src/rag/summary-intent.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { summaryIntent, resolveSummarySource } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
test('recognizes summary requests in three languages', () => {
  for (const q of ['Summarise this file', 'इस फ़ाइल का सारांश दें', 'ਇਸ ਫਾਈਲ ਦਾ ਸਾਰਾਂਸ਼ ਦਿਓ']) assert.equal(summaryIntent(q), 'Short');
  assert.equal(summaryIntent('What is the refund date?'), null);
});
test('asks for a source when selection is ambiguous', () => {
  const docs = [{ name: 'Alpha.pdf' }, { name: 'Beta.pdf' }];
  assert.equal(resolveSummarySource('Summarize this file', docs), null);
  assert.equal(resolveSummarySource('Summarize Beta', docs), docs[1]);
});
