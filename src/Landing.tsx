import { ArrowRight, ArrowUp, BookOpen, FileUp, MessagesSquare, ChevronDown, ExternalLink } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { BrandMark } from './Artwork';
import { InkBackdrop } from './InkBackdrop';
import { Reviews } from './Reviews';
import { FeatureCard } from './FeatureCard';
import { MagneticButton } from './MagneticButton';

const faqs = [
  { question: 'What is Sage?', answer: 'Sage is a document question-answering workspace. Upload your sources, ask a question, and follow the citations to see the passages behind the answer.' },
  { question: 'Which files can I upload?', answer: 'Sage supports PDF, DOCX, TXT, and Markdown files up to 20 MB each. Scanned PDFs need OCR before uploading so Sage can read their text.' },
  { question: 'Do I need an API key?', answer: 'No. Sage can return matching passages locally. For generated answers, configure an OpenAI or DeepSeek API key in the server’s .env file and restart the server.' },
  { question: 'How do citations work?', answer: 'Select a numbered citation in an answer to inspect its source passage. PDF citations also include page numbers when available.' },
  { question: 'Can I ask questions out loud?', answer: 'Yes. Use the microphone in the workspace in a supported browser and allow microphone access when prompted.' },
  { question: 'Where are my documents and chats saved?', answer: 'Extracted passages are stored in your browser’s IndexedDB and chat history in localStorage. Clearing browser data removes them. When an AI provider is enabled, relevant excerpts and recent conversation turns are sent to that provider.' }
];

function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return <div className={`landing-faq-item${open ? ' is-open' : ''}`}>
    <button type="button" className="faq-trigger" aria-expanded={open}
      aria-controls={id} onClick={() => setOpen(value => !value)}>
      {question}<ChevronDown size={20} aria-hidden="true"/>
    </button>
    <div className="faq-answer" id={id} aria-hidden={!open}>
      <div className="faq-answer-inner"><p>{answer}</p></div>
    </div>
  </div>;
}

export function SageWordmark() {
  return <strong className="landing-wordmark" aria-label="Sage">
    <svg className="wordmark-cap" viewBox="10 105 258 185" aria-hidden="true" focusable="false">
      <path d="M221 186C244 158 211 109 180 112C148 115 148 145 179 179C211 214 199 244 170 263C127 292 52 286 25 257C2 230 38 182 86 172C123 164 154 172 163 189C174 209 145 224 123 220C112 218 117 208 130 202C158 190 227 189 258 203" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/>
      <path d="M180 111C149 118 155 145 183 177C213 209 207 239 173 262C197 238 200 214 177 186C148 151 140 120 180 111Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
      <path d="M25 257C48 282 111 289 155 270C113 294 46 288 25 257Z" fill="currentColor"/>
      <path d="M257 202C265 205 263 210 259 208" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"/>
    </svg>age
  </strong>;
}

export function Landing({ onOpen, onLogin, showLogin }: {
  onOpen: () => void;
  onLogin: () => void;
  showLogin: boolean;
}) {
  const landingRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const arrivals = useRef<number[]>([]);

  useEffect(() => {
    const story = storyRef.current;
    if (!story) return;
    const panels = Array.from(story.querySelectorAll<HTMLElement>('.scene-panel'));
    const contents = panels.map(panel => panel.querySelector<HTMLElement>('.scene-content')!);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let height = 0;
    let extras: number[] = [];
    let active = -1;
    let positions: number[] = [];

    const render = () => {
      frame = 0;
      if (motion.matches) return;
      const offset = Math.max(0, window.scrollY - story.getBoundingClientRect().top - window.scrollY);
      let current = 0;
      panels.forEach((panel, i) => {
        const arrival = positions[i] ?? 0;
        const incoming = i === 0 ? 1 : Math.max(0, Math.min(1, (offset - arrival + height) / height));
        panel.style.transform = `translate3d(0, ${(1 - incoming) * height}px, 0)`;
        const contentOffset = Math.max(0, Math.min(extras[i], offset - arrival - height * .2));
        contents[i].style.transform = `translate3d(0, ${-contentOffset}px, 0)`;
        if (incoming >= .5) current = i;
      });
      if (current !== active) {
        panels.forEach((panel, i) => { panel.inert = i !== current; });
        active = current;
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(render); };
    const measure = () => {
      if (motion.matches) {
        story.style.removeProperty('height');
        panels.forEach(panel => { panel.style.removeProperty('transform'); panel.inert = false; });
        contents.forEach(content => content.style.removeProperty('transform'));
        active = -1;
        return;
      }
      height = Math.max(1, story.querySelector<HTMLElement>('.landing-scene')?.clientHeight ?? window.innerHeight);
      extras = contents.map(content => Math.max(0, content.offsetHeight - height));
      positions = [0];
      for (let i = 1; i < panels.length; i++) {
        positions.push(positions[i - 1] + height * 1.2 + extras[i - 1]);
      }
      arrivals.current = positions;
      story.style.height = `${positions[positions.length - 1] + extras[extras.length - 1] + height * 1.2}px`;
      render();
    };
    const observer = new ResizeObserver(measure);
    contents.forEach(content => observer.observe(content));
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', measure);
    motion.addEventListener('change', measure);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', measure);
      motion.removeEventListener('change', measure);
      panels.forEach(panel => { panel.inert = false; });
    };
  }, []);

  function goTo(index: number) {
    const story = storyRef.current;
    if (!story) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      story.querySelectorAll('.scene-panel')[index]?.scrollIntoView({ behavior: 'instant' });
      return;
    }
    window.scrollTo({ top: story.offsetTop + (arrivals.current[index] ?? 0), behavior: 'smooth' });
  }

  return <div className="landing" ref={landingRef}>
    <InkBackdrop landing/>
    <div className="landing-scroll-story" ref={storyRef}>
      <div className="landing-scene">
        <div className="scene-panel scene-hero"><div className="scene-content">
          <div className="landing-stage">
            <header className="landing-header">
              <button className="landing-brand" onClick={onOpen} aria-label="Sage workspace"><BrandMark/><SageWordmark/></button>
              <nav aria-label="Landing navigation">
                <button className="landing-nav-link" onClick={() => goTo(1)}>How it works</button>
                <button className="landing-nav-link" onClick={() => goTo(2)}>FAQs</button>
                <button className="landing-nav-link" onClick={() => goTo(3)}>Reviews</button>
              </nav>
              <div className="landing-header-actions">
                {showLogin && <button className="landing-login" onClick={onLogin}>Log in</button>}
                <MagneticButton className="landing-nav-button" onClick={onOpen}>Open workspace <ArrowRight size={16}/></MagneticButton>
              </div>
            </header>
            <main className="landing-hero">
              <div className="landing-copy">
                <h1><span>Your documents</span><em>in conversation.</em></h1>
                <div className="landing-actions">
                  <button className="landing-secondary" onClick={() => goTo(1)}>How it works <ChevronDown size={17}/></button>
                </div>
              </div>
            </main>
            <button className="landing-scroll" onClick={() => goTo(1)} aria-label="Scroll to how it works"><ChevronDown size={19}/></button>
          </div>
        </div></div>
        <div className="scene-panel scene-features"><div className="scene-content">
          <section className="landing-features" id="how-it-works" aria-labelledby="features-title">
            <div className="landing-features-inner">
              <div className="landing-eyebrow"><span/> How it works</div>
              <h2 id="features-title">From documents to answers</h2>
              <div className="landing-feature-grid">
                {[
                  { icon: FileUp, title: 'Add your sources', text: 'Upload PDF, DOCX, TXT, or Markdown files to your workspace.' },
                  { icon: MessagesSquare, title: 'Ask a question', text: 'Type your question or use voice input in a supported browser.' },
                  { icon: BookOpen, title: 'Follow the sources', text: 'Open numbered citations to see the passages behind each answer.' }
                ].map(({ icon, title, text }, i) => <FeatureCard key={title} icon={icon} title={title} text={text} step={i + 1}/>)}
              </div>
              <MagneticButton className="landing-primary" onClick={onOpen}>Open Sage workspace <ArrowRight size={18}/></MagneticButton>
            </div>
          </section>
        </div></div>
        <div className="scene-panel scene-faq"><div className="scene-content">
          <section className="landing-faq" id="faqs" aria-labelledby="faq-title">
            <div className="landing-faq-inner">
              <div className="landing-eyebrow"><span/> FAQs</div>
              <h2 id="faq-title">Frequently asked questions</h2>
              <div className="landing-faq-list">
                {faqs.map(({ question, answer }) => <FaqItem key={question} question={question} answer={answer}/>)}
              </div>
            </div>
          </section>
        </div></div>
        <div className="scene-panel scene-reviews"><div className="scene-content">
          <Reviews/>
          <footer className="landing-footer"><div className="landing-footer-inner">
            <div className="landing-footer-main">
              <div><button className="landing-brand" onClick={onOpen} aria-label="Sage workspace"><BrandMark/><SageWordmark/></button><p>Your documents, in conversation.</p></div>
              <nav aria-label="Footer navigation">
                <button onClick={onOpen}>Open workspace</button>
                <button onClick={() => goTo(1)}>How it works</button>
                <button onClick={() => goTo(2)}>FAQs</button>
                <button onClick={() => goTo(3)}>Reviews</button>
                <a href="https://github.com/simplyhasrat/chatbot" target="_blank" rel="noreferrer">GitHub <ExternalLink size={15}/></a>
              </nav>
            </div>
            <div className="landing-footer-bottom"><span>© {new Date().getFullYear()} Sage</span>
              <button onClick={() => goTo(0)}>Back to top <ArrowUp size={15}/></button>
            </div>
          </div></footer>
        </div></div>
      </div>
    </div>
  </div>;
}
