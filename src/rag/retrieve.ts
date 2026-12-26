import type { Citation, SourceDocument } from './types';

const stop = new Set('a an the is are was were be been being do does did can could would should will to of in on at for from with by and or as it its this that these those how what which who when where why i me my we our you your they their about tell explain please give summarize summary document documents'.split(' '));
function tokens(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [])
    .filter(word => word.length > 1 && !stop.has(word))
    .map(word => word.length > 4 ? word.replace(/(ies|ing|s)$/, ending => ending === 'ies' ? 'y' : '') : word);
}

export function retrieve(question: string, docs: SourceDocument[], previousQuestion?: string): Citation[] {
  const query = tokens(question);
  const followUp = /\b(it|its|they|them|that|those|more|also)\b/i.test(question);
  const terms = [...new Set([...query, ...(followUp && previousQuestion ? tokens(previousQuestion) : [])])];
  const rows = docs.flatMap(doc => doc.passages.map(p => ({
    citation: { documentId: doc.id, name: doc.name, location: p.location, text: p.text, passageId: p.id },
    words: tokens(p.text), title: tokens(doc.name.replace(/\.[^.]+$/, ''))
  })));
  if (!rows.length) return [];
  const broad = /\b(summarize|summary|overview|main points|key points)\b/i.test(question);
  const avg = rows.reduce((sum, r) => sum + r.words.length, 0) / rows.length || 1;
  const df = new Map(terms.map(t => [t, rows.filter(r => r.words.includes(t) || r.title.includes(t)).length]));
  const ranked = rows.map(row => {
    let score = 0;
    for (const term of terms) {
      const tf = row.words.filter(w => w === term).length;
      const idf = Math.log(1 + (rows.length - (df.get(term) || 0) + 0.5) / ((df.get(term) || 0) + 0.5));
      if (tf) score += idf * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * row.words.length / avg));
      if (row.title.includes(term)) score += idf * 0.9;
    }
    if (broad && !terms.length) score = 0.1;
    return { ...row, score };
  }).filter(row => row.score > 0).sort((a, b) => b.score - a.score);
  const minimum = (ranked[0]?.score || 0) * 0.48;
  return ranked.filter(row => row.score >= minimum).slice(0, 5).map(row => row.citation);
}

export function extractAnswer(question: string, citations: Citation[]): string {
  if (!citations.length) return 'I couldn’t find enough information in your sources to answer that question. Try rephrasing it or uploading a relevant document.';
  const terms = tokens(question);
  const ranked = citations.flatMap((citation, index) =>
    (citation.text.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [citation.text])
      .map(sentence => ({ sentence: sentence.trim(), index, score: tokens(sentence).filter(t => terms.includes(t)).length }))
  ).filter(x => x.sentence.length > 15).sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const selected = ranked.filter(x => {
    if (seen.has(x.sentence) || (x.score === 0 && seen.size > 0 && !/summar|overview|main points|key points/i.test(question))) return false;
    seen.add(x.sentence); return true;
  }).slice(0, 4);
  return selected.map(x => `${x.sentence} [${x.index + 1}]`).join('\n\n');
}
