import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { LeafPet } from './Artwork';

export const guideSteps = [
  { title: 'Hi, I’m Zest!', text: 'I’m your guide to Sage. I can help you find your way around. Drag me around or click me to see my controls.', target: '' },
  { title: 'Your workspace', text: 'Use Ask documents to chat, or open Document library to browse your sources. On a small screen, these live in the menu at the top left.', target: 'navigation', side: true },
  { title: 'Add your documents', text: 'Upload PDF, DOCX, TXT, or Markdown files here. You can also drag files onto the upload area. Your sources appear below it.', target: 'upload', side: true, action: 'Upload a file' },
  { title: 'Explore your library', text: 'The library lets you search, open, and remove documents. Select a source to see its extracted passages.', target: 'library', side: true, action: 'Open library' },
  { title: 'Ask a question', text: 'Type a question here and press Enter or the send arrow. Add source lets you upload from the chat too. Shift + Enter adds a line.', target: 'composer', action: 'Try a question' },
  { title: 'Ask with your voice', text: 'Use the microphone to dictate a question. Your browser may ask for microphone permission. Review the text before sending.', target: 'voice', action: 'Try voice input' },
  { title: 'Check the sources', text: 'Answers include numbered references. Select one to see the passage behind it. Try a suggested question to see this in action.', target: 'suggestions', action: 'Try a sample question' },
  { title: 'Return to a conversation', text: 'Recent chats appear in the sidebar. Select a chat to reopen it or use the plus button to start a new one. Your history stays in this browser.', target: 'history', side: true, action: 'Start a new chat' },
  { title: 'Workspace settings', text: 'Settings show your answer engine and storage details. The moon or sun switches the theme. You can replay this guide from settings anytime.', target: 'settings', action: 'Open settings' },
  { title: 'You’re ready!', text: 'Click me for voice and roaming controls, or pick me up and move me around. I’ll be here when you need a hand.' }
];

export function Guide({ step, onStep, onClose, onAction }: {
  step: number; onStep: (step: number) => void; onClose: () => void; onAction: () => void;
}) {
  const current = guideSteps[step];
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, [step]);
  return <section className={`zest-guide ${[4, 5, 6].includes(step) ? 'guide-near-top' : ''}`} role="dialog" aria-label="Sage welcome guide" tabIndex={-1} ref={panel}>
    <div className="guide-top">
      <span className="guide-avatar"><LeafPet/></span>
      <span className="guide-kicker">Zest’s workspace tour</span>
      <button className="icon-button" onClick={onClose} aria-label="Skip guide"><X size={18}/></button>
    </div>
    <h2>{current.title}</h2>
    <p>{current.text}</p>
    {current.action && <button className="guide-action" onClick={onAction}>{current.action} <ArrowRight size={15}/></button>}
    <div className="guide-progress" aria-label={`Step ${step + 1} of ${guideSteps.length}`}>
      {guideSteps.map((s, i) => <span key={s.title} className={i <= step ? 'complete' : ''}/>)}
    </div>
    <div className="guide-footer">
      <button className="guide-skip" onClick={onClose}>Skip tour</button>
      <span>{step + 1} / {guideSteps.length}</span>
      <div>
        {step > 0 && <button className="guide-back" onClick={() => onStep(step - 1)} aria-label="Previous step"><ArrowLeft size={17}/></button>}
        <button className="guide-next" onClick={() => step === guideSteps.length - 1 ? onClose() : onStep(step + 1)}>
          {step === guideSteps.length - 1 ? 'Done' : step === 0 ? 'Start tour' : 'Next'} <ArrowRight size={16}/>
        </button>
      </div>
    </div>
  </section>;
}
