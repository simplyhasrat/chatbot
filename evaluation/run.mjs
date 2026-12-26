import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/rag/retrieve.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { retrieve, extractAnswer } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const fixtures = [
  { id: 'en', texts: ['Invoices are issued every month.', 'The library opens at nine on Monday.', 'The refund period is thirty days.'] },
  { id: 'hi', texts: ['बिल हर महीने जारी किए जाते हैं।', 'पुस्तकालय सोमवार को नौ बजे खुलता है।', 'वापसी की अवधि तीस दिन है।'] },
  { id: 'pa', texts: ['ਬਿੱਲ ਹਰ ਮਹੀਨੇ ਜਾਰੀ ਹੁੰਦੇ ਹਨ।', 'ਲਾਇਬ੍ਰੇਰੀ ਸੋਮਵਾਰ ਨੂੰ ਨੌਂ ਵਜੇ ਖੁੱਲ੍ਹਦੀ ਹੈ।', 'ਵਾਪਸੀ ਦੀ ਮਿਆਦ ਤੀਹ ਦਿਨ ਹੈ।'] }
];
const docs = fixtures.map(f => ({ id: f.id, name: f.id + '.txt', passages: f.texts.map((text, i) => ({
  id: f.id + i, text, location: 'Section ' + (i + 1)
})) }));
const cases = [
  ['When are invoices issued?', 'en0'], ['When does the library open on Monday?', 'en1'],
  ['What is the refund period?', 'en2'], ['What is the weather on Mars?', null],
  ['बिल कब जारी किए जाते हैं?', 'hi0'], ['पुस्तकालय सोमवार को कब खुलता है?', 'hi1'],
  ['वापसी की अवधि कितनी है?', 'hi2'], ['मंगल ग्रह का तापमान बताओ', null],
  ['ਬਿੱਲ ਕਦੋਂ ਜਾਰੀ ਹੁੰਦੇ ਹਨ?', 'pa0'], ['ਲਾਇਬ੍ਰੇਰੀ ਸੋਮਵਾਰ ਨੂੰ ਕਦੋਂ ਖੁੱਲ੍ਹਦੀ ਹੈ?', 'pa1'],
  ['ਵਾਪਸੀ ਦੀ ਮਿਆਦ ਕਿੰਨੀ ਹੈ?', 'pa2'], ['ਮੰਗਲ ਗ੍ਰਹਿ ਦਾ ਤਾਪਮਾਨ ਦੱਸੋ', null]
];
let hits = 0, answerable = 0, correctCites = 0, emittedCites = 0, abstain = 0, unknown = 0;
for (const [question, expected] of cases) {
  const results = retrieve(question, docs);
  const answer = extractAnswer(question, results);
  if (expected) {
    answerable++;
    if (results.some(r => r.passageId === expected)) hits++;
  } else {
    unknown++;
    if (!results.length) abstain++;
  }
  for (const match of answer.matchAll(/\[(\d+)\]/g)) {
    emittedCites++;
    if (results[Number(match[1]) - 1]?.passageId === expected) correctCites++;
  }
  console.log(JSON.stringify({ question, expected, retrieved: results.map(r => r.passageId) }));
}
console.log(JSON.stringify({ mode: 'local keyword retrieval and extractive answers', cases: cases.length,
  recallAt5: hits / answerable, citationPrecision: emittedCites ? correctCites / emittedCites : null,
  abstention: abstain / unknown }, null, 2));
