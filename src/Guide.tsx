import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export const guideSteps = [
  { title: 'Hi, I’m Zest!', text: 'Welcome to Sage! I’ll show you around. Tap my bubble to continue, or skip the tour anytime.', target: '' },
  { title: 'Your reading desk', text: 'Your sources, conversation and evidence live here. On smaller screens, use the tabs or swipe between views.', target: 'navigation', side: true },
  { title: 'Add a source', text: 'Upload PDF, DOCX, TXT, Markdown, audio or video up to 20 MB each. Scanned PDFs can use English, Hindi or Punjabi OCR.', target: 'upload', side: true },
  { title: 'Watch processing', text: 'Your source moves through uploading, extracting or transcribing, indexing and ready. Keep the workspace open while it processes. Failed jobs can be retried.', target: 'upload', side: true },
  { title: 'Ask a question', text: 'Type a question here or use the microphone if your browser supports it. Review your words before sending.', target: 'composer' },
  { title: 'Follow the evidence', text: 'Open a numbered citation to read its passage, jump to a PDF page or seek to a recording timestamp.', target: 'evidence' },
  { title: 'Summarize a source', text: 'Choose Summarize in the source viewer for Short, Detailed, Key points or Chapters. Local model summaries can be cancelled or retried.', target: 'summarize' },
  { title: 'Find your library', text: 'Open the library to inspect or remove sources. Recent chats are in the sidebar too.', target: 'library', side: true },
  { title: 'Local processing and limits', text: 'Each upload is limited to 20 MB. Processing needs this workspace open. Files and chats are stored in this browser. Local AI uses your machine’s resources.', target: 'settings' },
  { title: 'What I can’t do', text: 'I answer from your sources and can make mistakes. Video visuals aren’t analyzed. Check important answers with a qualified professional when appropriate.', target: '' },
  { title: 'You’re ready!', text: 'Summaries send source text to local Ollama, and transcription runs on your machine. Browser voice input may use your browser’s speech service. Replay this tour in settings anytime.', target: 'settings' }
];

export function Guide({ step, petPoint, onStep, onClose }: {
  petPoint: { x: number; y: number } | null; step: number; onStep: (step: number) => void; onClose: () => void;
}) {
  const current = guideSteps[step];
  const panel = useRef<HTMLElement>(null);
  const [bubbleHeight, setBubbleHeight] = useState(260);
  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, [step]);
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setBubbleHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const width = Math.min(330, window.innerWidth - 24);
  const point = petPoint ?? { x: window.innerWidth - 140, y: 90 };
  const right = point.x + 120 + 10;
  const left = point.x - width - 10;
  const side = right + width <= window.innerWidth - 12 ? 'right' : left >= 12 ? 'left' : 'vertical';
  const x = side === 'right' ? right : side === 'left' ? left
    : Math.max(12, Math.min(window.innerWidth - width - 12, point.x + 60 - width / 2));
  const y = side === 'vertical'
    ? (point.y + 120 + 10 + bubbleHeight <= window.innerHeight - 12 ? point.y + 130 : point.y - bubbleHeight - 10)
    : point.y + 60 - bubbleHeight / 2;
  const top = Math.max(12, Math.min(window.innerHeight - bubbleHeight - 12, y));
  const bubbleSide = side === 'vertical' && top < point.y ? 'above' : side;
  return <section className={`guide-bubble bubble-${bubbleSide}`} role="dialog" aria-label="Zest’s workspace tour"
    tabIndex={-1} ref={panel} onKeyDown={event => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft' && step > 0) { event.preventDefault(); onStep(step - 1); }
    }} style={{ left: x, top, width, '--tail-y': `${Math.max(20, Math.min(bubbleHeight - 65, point.y + 60 - top))}px` } as React.CSSProperties}>
    <div className="guide-speech">
      <button className="speech-close" onClick={onClose} aria-label="Skip tour" title="Skip tour"><X size={16}/></button>
      <button className="speech-continue" aria-label={step === guideSteps.length - 1 ? 'Finish Zest’s tour' : 'Continue Zest’s tour'}
        onClick={() => step === guideSteps.length - 1 ? onClose() : onStep(step + 1)}>
        <strong>{current.title}</strong>
        <span>{current.text}</span>
      </button>
    </div>
  </section>;
}
