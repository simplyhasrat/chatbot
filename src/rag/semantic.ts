import { retrieve } from './retrieve';
import type { Citation, SourceDocument } from './types';

async function post(path: string, data: unknown, token: string, signal?: AbortSignal) {
  const response = await fetch(path, { method: 'POST', headers: {
    'Content-Type': 'application/json', Authorization: 'Bearer ' + token
  }, body: JSON.stringify(data), signal });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Search model unavailable.');
  return result;
}
export async function embedDocument(doc: SourceDocument, token: string, signal?: AbortSignal, embeddingModel = 'bge-m3'): Promise<SourceDocument> {
  const passages = [];
  for (let i = 0; i < doc.passages.length; i += 32) {
    const batch = doc.passages.slice(i, i + 32);
    const { vectors } = await post('/api/embeddings', { texts: batch.map(p => p.text) }, token, signal);
    if (!Array.isArray(vectors) || vectors.length !== batch.length) throw new Error('Invalid embedding response.');
    passages.push(...batch.map((p, j) => ({ ...p, embedding: vectors[j] as number[], embeddingModel })));
  }
  return { ...doc, passages };
}
function cosine(a: number[], b: number[]) {
  if (a.length !== b.length || !a.length) return 0;
  let dot = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
  return aa && bb ? dot / Math.sqrt(aa * bb) : 0;
}
export async function retrieveHybrid(question: string, docs: SourceDocument[], token: string, previous?: string, embeddingModel = 'bge-m3'): Promise<Citation[]> {
  const lexical = retrieve(question, docs, previous);
  const indexed = docs.flatMap(doc => doc.passages.filter(p => p.embedding?.length && p.embeddingModel === embeddingModel).map(p => ({ doc, p })));
  if (!indexed.length) return lexical;
  const { vectors } = await post('/api/embeddings', { texts: [question + (previous ? '\\nContext: ' + previous : '')] }, token);
  if (!vectors?.[0]) return lexical;
  const semantic = indexed.map(({ doc, p }) => ({
    citation: { documentId: doc.id, name: doc.name, location: p.location, text: p.text, passageId: p.id },
    score: cosine(vectors[0], p.embedding!)
  })).filter(r => r.score > 0.15).sort((a, b) => b.score - a.score).slice(0, 20);
  const fused = new Map<string, { citation: Citation; score: number }>();
  const add = (c: Citation, rank: number) => {
    const old = fused.get(c.passageId);
    fused.set(c.passageId, { citation: c, score: (old?.score || 0) + 1 / (60 + rank) });
  };
  lexical.forEach(add);
  semantic.forEach((r, i) => add(r.citation, i));
  const candidates = [...fused.values()].sort((a, b) => b.score - a.score).slice(0, 15).map(r => r.citation);
  if (!candidates.length) return lexical;
  try {
    const { ids } = await post('/api/rerank', { question, candidates: candidates.map(c => ({ id: c.passageId, text: c.text })) }, token);
    const lookup = new Map(candidates.map(c => [c.passageId, c]));
    return (ids as string[]).map(id => lookup.get(id)).filter((c): c is Citation => Boolean(c)).slice(0, 5);
  } catch { return candidates.slice(0, 5); }
}
