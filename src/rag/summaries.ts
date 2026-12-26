import type { SourceDocument } from './types';

export type SummaryKind = 'Short' | 'Detailed' | 'Key points' | 'Chapters';
export interface SummarySection {
  location: string;
  text: string;
  passageId: string;
  start?: number;
}
export interface SourceSummary {
  kind: SummaryKind;
  sections: SummarySection[];
  overview: string;
  unreadable: string[];
  version: string;
}

function sentences(text: string): string[] {
  return (text.match(/[^.!?।॥]+[.!?।॥]+|[^.!?।॥]+$/gu) || [text]).map(s => s.trim()).filter(Boolean);
}
export function summarizeSource(doc: SourceDocument, kind: SummaryKind): SourceSummary {
  const version = 'v2:' + doc.id + ':' + doc.passages.length + ':' + doc.passages.map(p => p.text.length).join(',');
  const key = 'sage-summary:' + version + ':' + kind;
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved) as SourceSummary;
  } catch { /* Cache is optional. */ }
  const groups = new Map<string, typeof doc.passages>();
  for (const passage of doc.passages) {
    const chapter = passage.start === undefined ? null : Math.floor(passage.start / 300) * 300;
    const time = chapter === null ? '' : [Math.floor(chapter / 3600), Math.floor(chapter / 60) % 60, chapter % 60]
      .map(n => String(n).padStart(2, '0')).join(':');
    const location = kind === 'Chapters' && chapter !== null ? time : passage.location;
    const list = groups.get(location) || [];
    list.push(passage);
    groups.set(location, list);
  }
  const sections = Array.from(groups, ([location, passages]) => {
    const extracts = passages.map(p => sentences(p.text).slice(0, kind === 'Detailed' ? 3 : 1).join(' ')).filter(Boolean);
    return { location, text: extracts.join(' '), passageId: passages[0].id, start: passages[0].start };
  });
  const result: SourceSummary = {
    kind, sections,
    overview: sections.filter((_, i) => sections.length <= 6 || i % Math.ceil(sections.length / 6) === 0)
      .map(s => sentences(s.text)[0] || '').filter(Boolean).join(' ').slice(0, 1200),
    unreadable: doc.unreadable || [], version
  };
  try { localStorage.setItem(key, JSON.stringify(result)); } catch { /* Cache is optional. */ }
  return result;
}
