import type { SourceDocument } from './types';

export type SummaryKind = 'Short' | 'Detailed' | 'Key points' | 'Chapters';
export interface SummarySection {
  location: string;
  text: string;
  passageId: string;
  citations: string[];
  start?: number;
}
export interface SourceSummary {
  sections: SummarySection[];
  overview: string;
  citations: string[];
  failed: { locations: string[]; error: string }[];
}
export interface SummaryProgress { completed: number; total: number; stage: string }

export function summaryCacheKey(doc: SourceDocument, kind: SummaryKind) {
  let hash = 2166136261;
  for (const p of doc.passages) {
    for (const c of p.id + ':' + p.location + ':' + p.text) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  }
  return 'sage-model-summary-v1:' + doc.id + ':' + (hash >>> 0) + ':' + kind;
}
export async function summarizeSource(doc: SourceDocument, kind: SummaryKind, token: string,
  signal: AbortSignal, progress: (p: SummaryProgress) => void): Promise<SourceSummary> {
  const key = summaryCacheKey(doc, kind);
  try {
    const cached = localStorage.getItem(key);
    if (cached) return JSON.parse(cached) as SourceSummary;
  } catch { /* Cache is optional. */ }
  const response = await fetch('/api/summary', { method: 'POST', signal, headers: {
    'Content-Type': 'application/json', Authorization: 'Bearer ' + token
  }, body: JSON.stringify({ kind, passages: doc.passages.map(({ id, location, text, start }) => ({ id, location, text, start })) }) });
  if (!response.ok || !response.body) throw new Error('Log in and start the local model to summarize.');
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let buffer = '', result: SourceSummary | undefined;
  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split('\n'); buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (event.type === 'progress') progress(event);
      if (event.type === 'error') throw new Error(event.error);
      if (event.type === 'result') result = event.result;
    }
    if (done) break;
  }
  if (!result) throw new Error('Summary ended before completion.');
  if (!result.failed.length && !doc.unreadable?.length) {
    try { localStorage.setItem(key, JSON.stringify(result)); } catch { /* Cache is optional. */ }
  }
  return result;
}
