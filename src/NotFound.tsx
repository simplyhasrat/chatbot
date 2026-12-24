import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BrandMark } from './Artwork';
import { InkBackdrop } from './InkBackdrop';
import { SageWordmark } from './Landing';

export function NotFound() {
  return <div className="not-found-page">
    <InkBackdrop landing/>
    <header className="not-found-header">
      <a href="/#workspace" className="not-found-brand landing-brand" aria-label="Sage workspace"><BrandMark/><SageWordmark/></a>
    </header>
    <main className="not-found-main">
      <div className="not-found-card">
        <div className="not-found-code">404</div>
        <h1>Page not found</h1>
        <p>This page doesn’t exist or may have moved. Head back to Sage to continue.</p>
        <div className="not-found-actions">
          <a className="not-found-home" href="/"><ArrowLeft size={18}/> Back to Sage</a>
          <a className="not-found-workspace" href="/#workspace">Open workspace <ArrowRight size={17}/></a>
        </div>
      </div>
    </main>
  </div>;
}
