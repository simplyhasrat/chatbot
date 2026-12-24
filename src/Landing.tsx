import { ArrowRight, BookOpen, FileUp, MessagesSquare, ChevronDown } from 'lucide-react';
import { BrandMark } from './Artwork';
import { InkBackdrop } from './InkBackdrop';

export function Landing({ onOpen }: { onOpen: () => void }) {
  function showFeatures() {
    document.getElementById('how-it-works')?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  }
  return <div className="landing">
    <div className="landing-stage">
      <InkBackdrop landing/>
      <header className="landing-header">
        <div className="landing-brand"><BrandMark/><strong>Sage</strong></div>
        <nav aria-label="Landing navigation">
          <button className="landing-nav-link" onClick={showFeatures}>How it works</button>
          <button className="landing-nav-button" onClick={onOpen}>Open workspace <ArrowRight size={16}/></button>
        </nav>
      </header>
      <main className="landing-hero">
        <div className="landing-copy">
          <div className="landing-eyebrow"><span/> Knowledge workspace</div>
          <h1>Your documents,<br/>in conversation.</h1>
          <p>Upload your documentation and ask questions in your own words. Sage finds answers with references you can follow.</p>
          <div className="landing-actions">
            <button className="landing-primary" onClick={onOpen}>Open Sage workspace <ArrowRight size={19}/></button>
            <button className="landing-secondary" onClick={showFeatures}>How it works <ChevronDown size={17}/></button>
          </div>
        </div>
      </main>
      <button className="landing-scroll" onClick={showFeatures} aria-label="Scroll to how it works"><ChevronDown size={19}/></button>
    </div>
    <section className="landing-features" id="how-it-works" aria-labelledby="features-title">
      <div className="landing-features-inner">
        <div className="landing-eyebrow"><span/> How it works</div>
        <h2 id="features-title">From documents to answers</h2>
        <div className="landing-feature-grid">
          {[
            { icon: FileUp, title: 'Add your sources', text: 'Upload PDF, DOCX, TXT, or Markdown files to your workspace.' },
            { icon: MessagesSquare, title: 'Ask a question', text: 'Type your question or use voice input in a supported browser.' },
            { icon: BookOpen, title: 'Follow the sources', text: 'Open numbered citations to see the passages behind each answer.' }
          ].map(({ icon: Icon, title, text }, i) => <article className="landing-feature" key={title}>
            <div className="landing-feature-icon"><Icon size={23}/></div>
            <span className="landing-step">0{i + 1}</span>
            <h3>{title}</h3><p>{text}</p>
          </article>)}
        </div>
        <button className="landing-primary" onClick={onOpen}>Open Sage workspace <ArrowRight size={18}/></button>
      </div>
    </section>
  </div>;
}
