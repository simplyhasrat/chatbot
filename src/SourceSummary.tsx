import { useState } from 'react';
import { summarizeSource, type SummaryKind } from './rag/summaries';
import type { SourceDocument } from './rag/types';

const kinds: SummaryKind[] = ['Short', 'Detailed', 'Key points', 'Chapters'];
export function SourceSummary({ doc, onPassage }: { doc: SourceDocument; onPassage: (id: string) => void }) {
  const [kind, setKind] = useState<SummaryKind>('Short');
  const summary = summarizeSource(doc, kind);
  return <section className="source-summary">
    <div className="summary-options" aria-label="Summary format">
      {kinds.map(k => <button key={k} aria-pressed={k === kind} onClick={() => setKind(k)}>{k}</button>)}
    </div>
    <p className="summary-coverage">Reviewed {summary.sections.length} readable sections.</p>
    {summary.unreadable.length > 0 && <p className="summary-warning">Could not read {summary.unreadable.join(', ')}.</p>}
    {kind === 'Short' && <p className="summary-overview">{summary.overview}</p>}
    <div className="summary-sections">
      {summary.sections.map((s, i) => <article key={s.location}>
        <button onClick={() => onPassage(s.passageId)}>{kind === 'Chapters' ? 'Chapter ' + (i + 1) + ' · ' : ''}{s.location}</button>
        <p>{kind === 'Short' ? s.text.split(/(?<=[.!?।॥])\s/u)[0] : s.text}</p>
      </article>)}
    </div>
  </section>;
}
