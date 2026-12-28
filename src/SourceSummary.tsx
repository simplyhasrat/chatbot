import { useEffect, useRef, useState } from 'react';
import { summarizeSource, type SummaryKind, type SourceSummary as Summary, type SummaryProgress } from './rag/summaries';
import type { SourceDocument } from './rag/types';

const kinds: SummaryKind[] = ['Short', 'Detailed', 'Key points', 'Chapters'];
export function SourceSummary({ doc, token, onPassage }: {
  doc: SourceDocument; token?: string; onPassage: (id: string) => void;
}) {
  const [kind, setKind] = useState<SummaryKind>('Short');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [progress, setProgress] = useState<SummaryProgress | null>(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    controller.current?.abort();
    setSummary(null); setProgress(null); setError(''); setRunning(false);
  }, [doc.id, kind]);
  async function generate() {
    if (!token) { setError('Log in to generate a summary.'); return; }
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setRunning(true); setError(''); setSummary(null); setProgress(null);
    try {
      const result = await summarizeSource(doc, kind, token, current.signal, setProgress);
      if (!current.signal.aborted) setSummary(result);
    } catch (e) {
      if (!current.signal.aborted) setError(e instanceof Error ? e.message : 'Summary failed.');
    } finally {
      if (controller.current === current) setRunning(false);
    }
  }
  const locations = new Map(doc.passages.map(p => [p.id, p.location]));
  const links = (ids: string[]) => <div className="summary-options">
    {ids.map(id => locations.has(id) && <button key={id} onClick={() => onPassage(id)}>{locations.get(id)}</button>)}
  </div>;
  return <section className="source-summary">
    <div className="summary-options" aria-label="Summary format">
      {kinds.map(k => <button key={k} aria-pressed={k === kind} onClick={() => setKind(k)}>{k}</button>)}
    </div>
    {!!doc.unreadable?.length && <p className="summary-warning">Could not read {doc.unreadable.join(', ')}.</p>}
    {running ? <div role="status">
      <p>{progress ? progress.stage + ' · ' + progress.completed + '/' + progress.total : 'Starting local summary…'}</p>
      <progress value={progress?.completed} max={progress?.total || 1}/>
      <button onClick={() => { controller.current?.abort(); setRunning(false); setError('Summary cancelled.'); }}>Cancel</button>
    </div> : <button className="secondary-button" onClick={() => void generate()}>{error ? 'Retry summary' : summary ? 'Regenerate summary' : 'Generate summary'}</button>}
    {error && <p role="alert" className="summary-warning">{error}</p>}
    {summary && <>
      {summary.failed.length > 0 && <div className="summary-warning" role="status">
        <strong>Some content could not be summarized.</strong>
        {summary.failed.map((f, i) => <p key={i}>{f.locations.join(', ')} · {f.error}</p>)}
        <button onClick={() => void generate()}>Retry</button>
      </div>}
      {summary.overview && <article className="summary-overview"><p>{summary.overview}</p>{links(summary.citations)}</article>}
      <div className="summary-sections">{summary.sections.map((s, i) => <article key={i}>
        <button onClick={() => onPassage(s.passageId)}>{kind === 'Chapters' ? 'Chapter ' + (i + 1) + ' · ' : ''}{s.location}</button>
        <p>{s.text}</p>{links(s.citations)}
      </article>)}</div>
    </>}
  </section>;
}
