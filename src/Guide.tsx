import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export const guideSteps = [
  { title: 'Hi, I’m Zest!', text: 'Welcome to Sage! I’ll show you around your workspace. Tap my bubble whenever you’re ready to keep going.', target: '' },
  { title: 'Your workspace', text: 'Here’s where we’ll work. You can ask me about your documents or open the library to see your sources.', target: 'navigation', side: true },
  { title: 'Add your documents', text: 'Start by dropping a PDF, DOCX, TXT, or Markdown file here. You can also click to choose a file.', target: 'upload', side: true },
  { title: 'Explore your library', text: 'Once your files are in, open the library to search them, inspect their passages, or remove a source.', target: 'library', side: true },
  { title: 'Ask a question', text: 'Type your question here and hit Enter. I’ll look through your sources and bring back the relevant passages.', target: 'composer' },
  { title: 'Ask with your voice', text: 'Prefer to speak? Tap the microphone and I’ll put your words in the question box. You can review them before sending.', target: 'voice' },
  { title: 'Check the sources', text: 'See the numbered references in an answer? Open one to read the passage it came from.', target: 'suggestions' },
  { title: 'Return to a conversation', text: 'Your recent chats live here. Pick one up again or use the plus button to start a fresh conversation.', target: 'history', side: true },
  { title: 'Workspace settings', text: 'You can check your answer engine here. If you ever want another look around, you can replay our tour from settings.', target: 'settings' },
  { title: 'You’re ready!', text: 'That’s the whole workspace! Click me anytime for my controls, or drag me around. I’ll be here if you need me.' }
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
      <button className="speech-close" onClick={onClose} aria-label="End tour"><X size={16}/></button>
      <button className="speech-continue" aria-label={step === guideSteps.length - 1 ? 'Finish Zest’s tour' : 'Continue Zest’s tour'}
        onClick={() => step === guideSteps.length - 1 ? onClose() : onStep(step + 1)}>
        <strong>{current.title}</strong>
        <span>{current.text}</span>
      </button>
    </div>
  </section>;
}
