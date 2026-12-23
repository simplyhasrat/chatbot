import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/rag/retrieve.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { retrieve, extractAnswer } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const docs = [
  { id: 'a', name: 'Access.md', passages: [{ id: 'a1', location: 'Section 1', text: 'Administrators can change member roles. Viewers have read-only access.' }] },
  { id: 'b', name: 'Billing.md', passages: [{ id: 'b1', location: 'Page 2', text: 'Invoices are issued monthly. Billing occurs on the first day of each month.' }] }
];
test('retrieves relevant source passages and cites them', () => {
  const results = retrieve('Who can change member roles?', docs);
  assert.equal(results[0].documentId, 'a');
  assert.match(extractAnswer('Who can change member roles?', results), /Administrators can change member roles\. \[1\]/);
});
test('returns a grounded no-answer response for unrelated questions', () => {
  const results = retrieve('How do rockets launch?', docs);
  assert.equal(results.length, 0);
  assert.match(extractAnswer('How do rockets launch?', results), /couldn’t find enough information/);
});
test('supports document summaries and empty workspaces', () => {
  assert.equal(retrieve('Summarize Billing', docs)[0].documentId, 'b');
  assert.deepEqual(retrieve('Anything', []), []);
});
