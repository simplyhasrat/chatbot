import { useEffect, useRef, useState } from 'react';
import { BookOpen, FileText, X } from 'lucide-react';
import type { Citation, SourceDocument } from './rag/types';
import { getSourceJob } from './rag/jobs';
import { isMediaFile } from './rag/media';
import { PdfPage, MediaPlayer } from './OriginalSource';
import { SourceSummary } from './SourceSummary';

export function SourceViewer({ source, document: doc, onClose, onSelect, token }: {
  token?: string;
  source: Citation | SourceDocument | null;
  document: SourceDocument | null;
  onClose: () => void;
  onSelect: (citation: Citation) => void;
}) {
  const activePassage = source && 'passageId' in source ? source.passageId : null;
  const selected = doc?.passages.find(p => p.id === activePassage);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'read' | 'summary'>('read');
  const [page, setPage] = useState(1);
  const passageRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    setFile(null); setMode('read'); setPage(1);
    if (doc) void getSourceJob(doc.id).then(job => { if (live) setFile(job?.file || null); }).catch(() => {});
    return () => { live = false; };
  }, [doc?.id]);
  useEffect(() => {
    if (selected?.page) setPage(selected.page);
    if (activePassage) setMode('read');
    const panel = scrollRef.current, passage = passageRef.current;
    if (activePassage && panel && passage) {
      panel.scrollTo({ top: passage.offsetTop - 12,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    } else if (panel) panel.scrollTop = 0;
  }, [doc?.id, activePassage, selected?.page]);

  function selectPassage(id: string) {
    const p = doc?.passages.find(item => item.id === id);
    if (!p || !doc) return;
    setMode('read');
    onSelect({ documentId: doc.id, name: doc.name, location: p.location, text: p.text, passageId: p.id });
  }
  const pages = doc?.passages.map(p => p.page || 0) || [];
  const maxPage = Math.max(1, ...pages, ...(doc?.unreadable || []).map(s => Number(s.match(/Page (\d+)/)?.[1] || 0)));
  return <aside data-guide="evidence" className="desk-viewer" aria-label="Source viewer">
    <div className="desk-viewer-bar">
      <span><BookOpen size={16}/> Evidence</span>
      <button className="icon-button desk-viewer-close" onClick={onClose} aria-label="Close source viewer"><X size={17}/></button>
    </div>
    {doc ? <>
      <div className="desk-viewer-title">
        <div className="desk-kicker"><span/> Source viewer</div>
        <h2>{doc.name}</h2>
        <p><FileText size={14}/> {doc.format.toUpperCase()}</p>
      </div>
      <div className="viewer-modes">
        <button aria-pressed={mode === 'read'} onClick={() => setMode('read')}>Read</button>
        <button data-guide="summarize" aria-pressed={mode === 'summary'} onClick={() => setMode('summary')}>Summarize</button>
      </div>
      <div className="desk-viewer-scroll" ref={scrollRef} tabIndex={0} aria-label="Source passages">
        {mode === 'summary' ? <SourceSummary key={doc.id} doc={doc} token={token} onPassage={selectPassage}/> : <>
          {file && doc.format === 'pdf' && <>
            <div className="page-controls"><button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button>
              <span>Page {page} / {maxPage}</span><button disabled={page >= maxPage} onClick={() => setPage(p => p + 1)}>Next</button></div>
            <PdfPage file={file} page={page} highlight={selected?.page === page ? selected.text : undefined}/>
          </>}
          {file && isMediaFile(file.name) && <MediaPlayer file={file} start={selected?.start}
            chapters={doc.passages.filter((p, i) => p.start !== undefined && (i === 0 || i % 8 === 0))
              .map(p => ({ label: p.location, start: p.start! }))} onSeek={() => {}}/>}
          {doc.passages.filter(p => !pages.some(Boolean) || p.page === page).map(p => <div key={p.id} ref={p.id === activePassage ? passageRef : undefined}
            className={`desk-passage ${p.id === activePassage ? 'is-cited' : ''}`}>
            <div className="desk-passage-label">{p.location}</div><p>{p.text}</p>
          </div>)}
          {!!doc.unreadable?.length && <p className="summary-warning">Unreadable: {doc.unreadable.join(', ')}</p>}
        </>}
      </div>
    </> : <div className="desk-viewer-empty">
      <BookOpen size={25}/><h2>No source selected</h2>
      <p>Choose a source or open a citation to read its passages here.</p>
    </div>}
  </aside>;
}
