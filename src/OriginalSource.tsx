import { useEffect, useRef, useState } from 'react';
import { timestamp } from './rag/media';

export function PdfPage({ file, page, highlight }: { file: File; page: number; highlight?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(280);
  const [error, setError] = useState('');
  const [marks, setMarks] = useState<{ left: number; top: number; width: number; height: number }[]>([]);
  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(entries => setWidth(Math.max(160, entries[0].contentRect.width)));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let live = true;
    let destroy: (() => Promise<void>) | undefined;
    let cancel: (() => void) | undefined;
    void (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
        destroy = () => task.destroy();
        const pdf = await task.promise;
        if (!live) return;
        const pdfPage = await pdf.getPage(Math.min(pdf.numPages, Math.max(1, page)));
        if (!live || !canvas.current) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = pdfPage.getViewport({ scale: width / base.width * ratio });
        const element = canvas.current;
        element.width = viewport.width; element.height = viewport.height;
        element.style.width = width + 'px';
        const render = pdfPage.render({ canvas: element, viewport });
        cancel = () => render.cancel();
        await render.promise;
        if (!live) return;
        const content = await pdfPage.getTextContent();
        const cssViewport = pdfPage.getViewport({ scale: width / base.width });
        const normalized = (highlight || '').toLocaleLowerCase().replace(/\s+/g, ' ');
        const boxes = normalized ? content.items.flatMap(item => {
          if (!('str' in item) || !item.str.trim() || !normalized.includes(item.str.trim().toLocaleLowerCase().replace(/\s+/g, ' '))) return [];
          const transform = pdfjs.Util.transform(cssViewport.transform, item.transform);
          const height = Math.hypot(transform[2], transform[3]);
          return [{ left: transform[4], top: transform[5] - height, width: item.width * width / base.width, height }];
        }) : [];
        setMarks(boxes);
        setError('');
      } catch { if (live) setError('The original page could not be displayed. Extracted text is available below.'); }
    })();
    return () => { live = false; cancel?.(); if (destroy) void destroy().catch(() => {}); };
  }, [file, page, width, highlight]);
  return <div className="original-pdf" ref={container}>
    {error && <p role="status">{error}</p>}
    <div className="pdf-surface">
      <canvas ref={canvas} aria-label={'Original PDF page ' + page}/>
      {marks.map((m, i) => <span key={i} className="pdf-highlight" style={m} aria-hidden="true"/>)}
    </div>
  </div>;
}

export function MediaPlayer({ file, start, chapters, onSeek }: {
  file: File; start?: number;
  chapters: { label: string; start: number }[]; onSeek: (time: number) => void;
}) {
  const [url, setUrl] = useState('');
  const [duration, setDuration] = useState(0);
  const player = useRef<HTMLMediaElement | null>(null);
  useEffect(() => {
    const next = URL.createObjectURL(file); setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  useEffect(() => {
    if (player.current && start !== undefined) player.current.currentTime = start;
  }, [start, url]);
  const props = { src: url || undefined, controls: true, onLoadedMetadata: () => {
    if (player.current) {
      setDuration(Number.isFinite(player.current.duration) ? player.current.duration : 0);
      if (start !== undefined) player.current.currentTime = start;
    }
  }};
  const video = /\.(mp4|mov|webm)$/i.test(file.name);
  return <div className="media-player">
    {url && (video ? <video {...props} ref={el => { player.current = el; }}/> : <audio {...props} ref={el => { player.current = el; }}/>)}
    {duration > 0 && <div className="media-timeline" aria-label="Chapter markers">
      {chapters.map((c, i) => <button key={i} style={{ left: Math.min(98, c.start / duration * 100) + '%' }}
        title={c.label + ' · ' + timestamp(c.start)} aria-label={c.label + ' at ' + timestamp(c.start)}
        onClick={() => { if (player.current) player.current.currentTime = c.start; onSeek(c.start); }}/>)}
    </div>}
    {video && <small>Transcript analysis only. Video visuals are not analyzed.</small>}
  </div>;
}
