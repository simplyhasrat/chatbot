import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  ArrowRight, ArrowUp, BookOpen, ChevronRight,
  CloudUpload, FileText, FolderOpen, Layers3, Menu, MessageSquare,
  MessagesSquare, Plus, Search, Settings2, ShieldCheck, Sparkles, Trash2, X, ListChecks, Sun, Moon,
  Lightbulb, PanelsTopLeft, PanelLeftClose, Mic, Square, LogOut, LogIn
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { BrandMark, LeafPet } from './Artwork';
import { AuthScreen } from './AuthScreen';
import { Sprout } from './Sprout';
import { Guide, guideSteps } from './Guide';
import { SourceViewer } from './SourceViewer';
import { useSourceJobs, deleteSourceJob } from './rag/jobs';
import type { ProcessingOptions } from './rag/documents';
import { embedDocument, retrieveHybrid } from './rag/semantic';
import { streamAnswer } from './rag/stream';
import { summarizeSource, type SummaryProgress, type SummaryKind } from './rag/summaries';
import { summaryIntent, resolveSummarySource } from './rag/summary-intent';
import { Landing, SageWordmark } from './Landing';
import { NotFound } from './NotFound';
import { speechService } from './utils/speech';
import { loadDocuments, sampleDocuments, saveDocuments } from './rag/documents';
import { extractAnswer, retrieve } from './rag/retrieve';
import type { Chat, Citation, SourceDocument, Turn } from './rag/types';
import { ACTIVE_KEY, CHAT_KEY, initialActiveId, initialChats, newChat } from './rag/chat-storage';
import { supabase } from './utils/supabase';
import { clearLegacyProviderCredentials } from './utils/storage';

const id = () => crypto.randomUUID();

const suggestions = [
  { icon: PanelsTopLeft, color: 'sage', title: 'What are the core features of Atlas?', label: 'Product overview' },
  { icon: ListChecks, color: 'blue', title: 'How do I get started with Atlas?', label: 'Getting started' },
  { icon: ShieldCheck, color: 'peach', title: 'What roles and permissions are available?', label: 'Security & access' },
  { icon: Lightbulb, color: 'mint', title: 'How do I invite teammates to a workspace?', label: 'Team collaboration' },
];

function JobList({ jobs, onCancel, onRetry, onRemove }: {
  jobs: import('./rag/jobs').SourceJob[];
  onCancel: (job: import('./rag/jobs').SourceJob) => void;
  onRetry: (job: import('./rag/jobs').SourceJob) => void;
  onRemove: (id: string) => void;
}) {
  if (!jobs.length) return null;
  return <div className="job-list" aria-live="polite">{jobs.map(job => <div className="job-row" key={job.id}>
    <strong>{job.file.name}</strong><span>{job.status}{job.total > 1 ? ' · ' + job.completed + '/' + job.total : ''}</span>
    {job.error && <p>{job.error}</p>}
    <div>{['Failed', 'Cancelled'].includes(job.status)
      ? <><button onClick={() => onRetry(job)}>Retry</button><button onClick={() => onRemove(job.id)}>Remove</button></>
      : <button onClick={() => onCancel(job)}>Cancel</button>}</div>
  </div>)}</div>;
}

function FileIcon({ format }: { format: string }) {
  const kind = format === 'pdf' ? 'pdf' : format === 'docx' ? 'word' : 'text';
  return <span className={`file-icon ${kind}`}><FileText size={19} strokeWidth={1.8}/></span>;
}

export default function App() {
  const client = supabase;
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [loginOpen, setLoginOpen] = useState(false);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState(() => window.location.hash === '#workspace');
  useEffect(() => { clearLegacyProviderCredentials(); }, []);
  useEffect(() => {
    if (!client) { setAuthReady(true); return; }
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
    });
    client.auth.getSession().then(({ data, error }) => {
      if (error) setAuthError(error.message);
      else setSession(data.session);
      setAuthReady(true);
    });
    return () => subscription.unsubscribe();
  }, [client]);
  useEffect(() => {
    const sync = () => setWorkspace(window.location.hash === '#workspace');
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  useEffect(() => {
    if (session) setLoginOpen(false);
  }, [session]);
  useEffect(() => {
    if (!authReady || pendingQuestion === null) return;
    if (session) setLoginOpen(false);
    else setLoginOpen(true);
  }, [authReady, pendingQuestion, session]);
  useEffect(() => {
    if (!loginOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeLogin();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [loginOpen]);
  function openWorkspace() { window.location.hash = 'workspace'; }
  function closeLogin() {
    setLoginOpen(false);
    setPendingQuestion(null);
  }
  function requestLogin(question?: string) {
    if (question !== undefined) setPendingQuestion(question);
    setLoginOpen(true);
  }
  if (!['/', '/index.html'].includes(window.location.pathname)) return <NotFound/>;
  return <>
    {workspace
      ? <Workspace key={session?.user.id ?? 'guest'} session={session}
        onRequireLogin={requestLogin}
        pendingQuestion={pendingQuestion}
        onPendingQuestionHandled={() => setPendingQuestion(null)}
        onOpenLogin={() => requestLogin()}
        onSignOut={client ? async () => {
          const { error } = await client.auth.signOut();
          return error?.message;
        } : undefined}/>
      : <Landing onOpen={openWorkspace} onLogin={() => requestLogin()}
        showLogin={!session && (!client || authReady)}/>}
    {loginOpen && <div className="auth-page" onMouseDown={event => {
      if (event.target === event.currentTarget) closeLogin();
    }}>
      {client
        ? <AuthScreen client={client} initialError={authError} onClose={closeLogin}/>
        : <AuthConfigurationError onClose={closeLogin}/>}
    </div>}
  </>;
}

function AuthConfigurationError({ onClose }: { onClose: () => void }) {
  return <section className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-config-title"
    onMouseDown={event => event.stopPropagation()}>
    <button className="auth-close" onClick={onClose} aria-label="Close sign-in"><X size={18}/></button>
    <div className="landing-brand auth-brand"><BrandMark/><SageWordmark/></div>
    <h1 id="auth-config-title">Sign-in is not configured</h1>
    <p className="auth-description" role="alert">Set the Supabase project URL and publishable key in your .env file, then restart the app.</p>
  </section>;
}

function Workspace({ session, onSignOut, onRequireLogin, pendingQuestion, onPendingQuestionHandled, onOpenLogin }: {
  session: Session | null;
  onSignOut?: () => Promise<string | undefined>;
  onRequireLogin: (question: string) => void;
  pendingQuestion: string | null;
  onPendingQuestionHandled: () => void;
  onOpenLogin: () => void;
}) {
  const user = session?.user;
  const userId = user?.id ?? 'guest';
  const [docs, setDocs] = useState<SourceDocument[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [chats, setChats] = useState<Chat[]>(() => initialChats(userId));
  const [activeId, setActiveId] = useState(() => initialActiveId(userId));
  const [view, setView] = useState<'ask' | 'library'>('ask');
  const [draft, setDraft] = useState('');
  const [listening, setListening] = useState(false);
  const listeningRef = useRef(false);
  const handledPendingQuestion = useRef<string | null>(null);
  useEffect(() => () => speechService.stopListening(), []);
  function toggleVoice() {
    if (listeningRef.current) {
      speechService.stopListening(); listeningRef.current = false; setListening(false); return;
    }
    if (!speechService.isSupported()) {
      setNotice('Voice input is unavailable in this browser. Try a browser with speech recognition support.'); return;
    }
    setView('ask');
    listeningRef.current = true; setListening(true);
    speechService.startListening(draft, setDraft, () => {
      listeningRef.current = false; setListening(false);
    }, () => {
      listeningRef.current = false; setListening(false);
      setNotice('Voice input failed. Check microphone permission and browser speech settings.');
    });
  }
  const [busy, setBusy] = useState(false);
  const [ocrLanguage, setOcrLanguage] = useState<NonNullable<ProcessingOptions['language']>>('eng');
  const [dragging, setDragging] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [guideStep, setGuideStep] = useState<number | null>(() => {
    if (new URLSearchParams(window.location.search).get('tour') === '1') return 0;
    try { return localStorage.getItem('sage-zest-guide-v2') ? null : 0; } catch { return 0; }
  });
  const [guideTarget, setGuideTarget] = useState<HTMLElement | null>(null);
  const [guidePetPoint, setGuidePetPoint] = useState<{ x: number; y: number } | null>(null);
  const guideOpenedSidebar = useRef(false);
  function closeGuide() {
    setGuideStep(null);
    setDeskTab('conversation');
    try { localStorage.setItem('sage-zest-guide-v2', 'seen'); } catch { /* Storage may be disabled. */ }
    if (guideOpenedSidebar.current) setSidebarOpen(false);
    guideOpenedSidebar.current = false;
  }
  function goToGuideStep(step: number) {
    setModal(null);
    setGuideStep(step);
  }
  useEffect(() => {
    if (guideStep === null) { setGuideTarget(null); return; }
    const step = guideSteps[guideStep];
    const mobile = window.matchMedia('(max-width: 1000px)').matches;
    if (mobile && step.side) { setSidebarOpen(true); guideOpenedSidebar.current = true; }
    else if (guideOpenedSidebar.current) { setSidebarOpen(false); guideOpenedSidebar.current = false; }
    if (!step.side) setView('ask');
    if (step.target === 'evidence' || step.target === 'summarize') {
      setViewerOpen(true); setDeskTab('evidence');
      if (docs[0]) setSelectedSource(docs[0]);
    } else setDeskTab('conversation');
    const timer = setTimeout(() => {
      const target = step.target ? document.querySelector<HTMLElement>(`[data-guide="${step.target}"]`)
        || (step.target === 'suggestions' ? document.querySelector<HTMLElement>('[data-guide="composer"]') : null) : null;
      setGuideTarget(target);
      target?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }, 100);
    return () => clearTimeout(timer);
  }, [guideStep]);
  useEffect(() => {
    if (!guideTarget) return;
    guideTarget.classList.add('guide-highlight');
    return () => guideTarget.classList.remove('guide-highlight');
  }, [guideTarget]);

  const [modal, setModal] = useState<'settings' | 'source' | null>(null);
  const [selectedSource, setSelectedSource] = useState<Citation | SourceDocument | null>(null);
  const [deskTab, setDeskTab] = useState<'sources' | 'conversation' | 'evidence'>('conversation');
  const [viewerOpen, setViewerOpen] = useState(true);
  const initializedViewer = useRef(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (loaded && !initializedViewer.current) {
      initializedViewer.current = true;
      if (docs[0]) setSelectedSource(docs[0]);
    }
  }, [loaded, docs]);
  const [dark, setDark] = useState(() => localStorage.getItem('sage-chat-theme') === 'dark');
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('sage-chat-theme', dark ? 'dark' : 'light');
  }, [dark]);
  const [model, setModel] = useState<string | null>(null);
  const [embeddings, setEmbeddings] = useState(false);
  const [embeddingModel, setEmbeddingModel] = useState('bge-m3');
  const [streamingText, setStreamingText] = useState('');
  const [summaryProgress, setSummaryProgress] = useState<SummaryProgress | null>(null);
  const [pendingSummary, setPendingSummary] = useState<SummaryKind | null>(null);
  const summaryController = useRef<AbortController | null>(null);
  useEffect(() => () => summaryController.current?.abort(), []);
  const [provider, setProvider] = useState('OpenAI');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const active = chats.find(c => c.id === activeId) || chats[0];
  const sampleOnly = docs.length > 0 && docs.every(d => d.sample);

  useEffect(() => {
    let alive = true;
    loadDocuments(userId).then(saved => {
      if (!alive) return;
      const initial = saved ?? sampleDocuments();
      setDocs(initial); setLoaded(true);
      if (saved === undefined) void saveDocuments(initial, userId).catch(() => setNotice('Could not save sources in browser storage.'));
    }).catch(() => { if (alive) { setDocs(sampleDocuments()); setLoaded(true); setNotice('Browser storage is unavailable. Changes may not persist.'); } });
    if (session) {
      fetch('/api/capabilities', { headers: { Authorization: `Bearer ${session.access_token}` } })
        .then(r => r.ok ? r.json() : null).then(s => { if (alive) { setEmbeddings(Boolean(s?.embeddings)); if (s?.embeddingModel) setEmbeddingModel(s.embeddingModel); } }).catch(() => {});
      fetch('/api/status', { headers: { Authorization: `Bearer ${session.access_token}` } })
        .then(r => r.ok ? r.json() : null).then(s => {
          if (alive && s?.generated) { setModel(s.model); setProvider('Local Ollama'); }
        }).catch(() => {});
    } else {
      setEmbeddings(false);
      setModel(null);
    }
    return () => { alive = false; };
  }, [userId, session?.access_token]);
  useEffect(() => {
    try { localStorage.setItem(`${CHAT_KEY}:${userId}`, JSON.stringify(chats)); } catch { setNotice('Could not save conversation history.'); }
  }, [chats, userId]);
  useEffect(() => { if (active) localStorage.setItem(`${ACTIVE_KEY}:${userId}`, active.id); }, [active?.id, userId]);
  useEffect(() => {
    if (active?.turns.length && view === 'ask') endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [active?.turns.length, busy, view]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') { setModal(null); setSidebarOpen(false); } };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);

  async function updateDocs(next: SourceDocument[]) {
    setDocs(next);
    try { await saveDocuments(next, userId); } catch { setNotice('Could not save sources in browser storage.'); }
  }
  const docsRef = useRef(docs);
  docsRef.current = docs;
  const sourceJobs = useSourceJobs(userId, loaded, async doc => {
    const next = [doc, ...docsRef.current.filter(d => d.id !== doc.id)];
    docsRef.current = next;
    await updateDocs(next);
    setNotice(doc.name + ' is ready.');
  }, setNotice, session?.access_token, embeddings, embeddingModel);
  const pendingJobs = sourceJobs.jobs.filter(job => job.status !== 'Ready');
  const uploading = pendingJobs.some(job => !['Failed', 'Cancelled'].includes(job.status));
  async function upload(files: FileList | File[]) {
    if (!loaded) return;
    await sourceJobs.enqueue(Array.from(files), ocrLanguage);
    setDragging(false);
    if (inputRef.current) inputRef.current.value = '';
  }
  function drop(e: DragEvent) {
    e.preventDefault(); setDragging(false);
    void upload(e.dataTransfer.files);
  }
  function startChat() {
    if (busy) return;
    const chat = active?.turns.length === 0 ? active : newChat();
    if (chat !== active) setChats(prev => [chat, ...prev]);
    setActiveId(chat.id); setView('ask'); setDeskTab('conversation'); setDraft(''); setSidebarOpen(false);
    setTimeout(() => textRef.current?.focus(), 0);
  }
  async function ask(question: string) {
    if (listeningRef.current) { speechService.stopListening(); listeningRef.current = false; setListening(false); }
    const q = question.trim();
    if (!q || busy) return;
    if (q.length > 4000) { setNotice('Questions must be 4,000 characters or fewer.'); return; }
    if (!session) { onRequireLogin(q); return; }
    if (!active || !docs.length) { setNotice('Upload a document before asking a question.'); return; }
    const chatId = active.id;
    const user: Turn = { id: id(), role: 'user', text: q };
    const userTurns = active.turns.filter(t => t.role === 'user');
    const previous = userTurns[userTurns.length - 1]?.text;
    const requestedKind = summaryIntent(q) || pendingSummary;
    const summaryDoc = requestedKind ? resolveSummarySource(q, docs) : null;
    let citations = requestedKind ? [] as Citation[] : retrieve(q, docs, previous);
    setChats(prev => prev.map(c => c.id === chatId ? {
      ...c, title: c.turns.length ? c.title : q.slice(0, 42) + (q.length > 42 ? '…' : ''),
      updatedAt: Date.now(), turns: [...c.turns, user]
    } : c));
    setDraft(''); setBusy(true); setView('ask'); setDeskTab('conversation');
    if (requestedKind) {
      const controller = new AbortController();
      summaryController.current = controller;
      let text: string;
      if (!summaryDoc) {
        setPendingSummary(requestedKind);
        text = 'Which source should I summarize? Please enter its name. Available sources: ' + docs.map(d => d.name).join(', ');
      } else {
        setPendingSummary(null);
        try {
          const result = await summarizeSource(summaryDoc, requestedKind, session.access_token, controller.signal, setSummaryProgress);
          const used = new Set([...result.citations, ...result.sections.flatMap(s => s.citations)]);
          citations = summaryDoc.passages.filter(p => used.has(p.id)).map(p => ({
            documentId: summaryDoc.id, name: summaryDoc.name, location: p.location, text: p.text, passageId: p.id
          }));
          const ref = (id: string) => { const index = citations.findIndex(c => c.passageId === id); return index >= 0 ? ' [' + (index + 1) + ']' : ''; };
          text = [result.overview + result.citations.map(ref).join(''),
            ...(requestedKind === 'Short' ? [] : result.sections.map(s => s.location + ref(s.passageId) + '\n' + s.text)),
            ...result.failed.map(f => 'Could not summarize: ' + f.locations.join(', ') + ' · ' + f.error),
            ...(summaryDoc.unreadable || []).map(l => 'Unreadable: ' + l)
          ].filter(Boolean).join('\n\n');
        } catch (e) {
          text = controller.signal.aborted ? 'Summary cancelled.' : 'Summary failed: ' + (e instanceof Error ? e.message : 'Please retry.');
        }
      }
      const turn: Turn = { id: id(), role: 'assistant', text, citations, mode: 'generated' };
      setChats(prev => prev.map(c => c.id === chatId ? { ...c, turns: [...c.turns, turn], updatedAt: Date.now() } : c));
      setSummaryProgress(null); summaryController.current = null; setBusy(false);
      return;
    }
    if (embeddings) {
      try { citations = await retrieveHybrid(q, docs, session.access_token, previous, embeddingModel); }
      catch { setNotice('Semantic search is unavailable. Using keyword results.'); }
    }
    let answer = extractAnswer(q, citations);
    let mode: Turn['mode'] = 'extractive';
    try {
      if (model && citations.length) {
        answer = await streamAnswer(q, citations, active.turns.slice(-4), session.access_token, setStreamingText);
        const references = [...answer.matchAll(/\[(\d+)\]/g)].map(m => Number(m[1]));
        if (!references.length || references.some(n => n < 1 || n > citations.length)) {
          answer = extractAnswer(q, citations);
          setNotice('The generated answer lacked valid references. Showing source excerpts.');
        } else mode = 'generated';
      }
    } catch (e) {
      setNotice(`${e instanceof Error ? e.message : 'Model unavailable.'} Showing matching excerpts instead.`);
    } finally {
      const assistant: Turn = { id: id(), role: 'assistant', text: answer, citations, mode };
      setChats(prev => prev.map(c => c.id === chatId ? { ...c, turns: [...c.turns, assistant], updatedAt: Date.now() } : c));
      setStreamingText('');
      setBusy(false);
    }
  }
  async function reindex(doc: SourceDocument) {
    if (!session || !embeddings) return;
    setNotice('Indexing ' + doc.name + '…');
    try {
      const indexed = await embedDocument(doc, session.access_token, undefined, embeddingModel);
      const next = docsRef.current.map(d => d.id === doc.id ? indexed : d);
      docsRef.current = next;
      await updateDocs(next);
      setNotice('Search index updated.');
    } catch { setNotice('Could not update the search index.'); }
  }
  useEffect(() => {
    if (pendingQuestion === null) {
      handledPendingQuestion.current = null;
      return;
    }
    if (!session || !loaded || handledPendingQuestion.current === pendingQuestion) return;
    handledPendingQuestion.current = pendingQuestion;
    onPendingQuestionHandled();
    void ask(pendingQuestion);
  }, [pendingQuestion, session?.access_token, loaded]);
  function openSource(source: Citation | SourceDocument) {
    setSelectedSource(source);
    setViewerOpen(true);
    setDeskTab('evidence');
    setSidebarOpen(false);
  }
  function removeSource(source: SourceDocument) {
    if (!confirm(`Remove “${source.name}” from your sources?`)) return;
    void updateDocs(docs.filter(d => d.id !== source.id));
    void deleteSourceJob(source.id).catch(() => {});
    if (selectedSource && ('documentId' in selectedSource ? selectedSource.documentId : selectedSource.id) === source.id) setSelectedSource(null);
    setModal(null); setNotice('Source removed.');
  }
  function navigate(next: 'ask' | 'library') { setView(next); setDeskTab('conversation'); setSidebarOpen(false); }
  function renderText(turn: Turn) {
    return turn.text.split(/(\[\d+\])/g).map((part, i) => {
      const match = part.match(/^\[(\d+)\]$/);
      const citation = match ? turn.citations?.[Number(match[1]) - 1] : undefined;
      return citation ? <button className="inline-cite" key={i} onClick={() => openSource(citation)}>{part}</button> : <span key={i}>{part}</span>;
    });
  }
  const visibleDocs = docs.filter(d => d.name.toLowerCase().includes(query.toLowerCase()));

  return <div className={`app-shell reading-desk mobile-desk-${deskTab} ${viewerOpen ? '' : 'viewer-closed'}`}
    onTouchStart={e => { touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
    onTouchEnd={e => {
      if (!touchStart.current || !window.matchMedia('(max-width: 1000px)').matches) return;
      const dx = e.changedTouches[0].clientX - touchStart.current.x;
      const dy = e.changedTouches[0].clientY - touchStart.current.y;
      touchStart.current = null;
      if (Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      const tabs = ['sources', 'conversation', 'evidence'] as const;
      const index = tabs.indexOf(deskTab);
      const next = tabs[index + (dx < 0 ? 1 : -1)];
      if (next) { setDeskTab(next); setSidebarOpen(false); }
    }}>
    <Sprout onMic={toggleVoice} listening={listening} busy={busy} processing={uploading} onGuide={() => goToGuideStep(0)}
      guiding={guideStep !== null && !modal} guideTarget={guideTarget} onGuidePosition={setGuidePetPoint}/>
    <input ref={inputRef} type="file" multiple accept=".pdf,.docx,.txt,.md,.markdown,.mp3,.wav,.m4a,.mp4,.mov,.webm" className="visually-hidden"
      onChange={e => { if (e.target.files) void upload(e.target.files); }} />
    {sidebarOpen && <div className="sidebar-scrim" onClick={() => setSidebarOpen(false)}/>}
    <aside className={`sidebar ${sidebarOpen ? 'is-open' : ''}`}>
      <div className="brand"><button className="brand-home" onClick={() => navigate('ask')} aria-label="Sage workspace"><BrandMark/><SageWordmark/></button>
        <button className="mobile-close icon-button" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar"><PanelLeftClose size={19}/></button>
      </div>
      <div className="sidebar-scroll">
        <div className="side-section nav-section" data-guide="navigation">
          <div className="section-label">Workspace</div>
          <button className={`nav-item ${view === 'ask' ? 'active' : ''}`} onClick={() => navigate('ask')}><MessagesSquare size={19}/> <span>Ask documents</span></button>
          <button data-guide="library" className={`nav-item ${view === 'library' ? 'active' : ''}`} onClick={() => navigate('library')}><FolderOpen size={19}/> <span>Document library</span><span className="nav-count">{docs.length}</span></button>
        </div>
        <div className="side-section sources-section">
          <div className="section-heading"><div className="section-label">Your sources</div><span className="count-pill">{docs.length}</span></div>
          <button data-guide="upload" className={`upload-zone ${dragging ? 'dragging' : ''}`} disabled={!loaded}
            onClick={() => inputRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={drop}>
            <CloudUpload size={23} strokeWidth={1.7}/>
            <strong>{uploading ? 'Processing files…' : 'Upload documents'}</strong>
            <span>Documents, audio, video</span>
          </button>
          <p className="upload-note">Audio and video use local transcription. Video visuals are not analyzed.</p>
          {embeddings && <p className="upload-note">Search indexing uses the local Ollama model.</p>}
          <label className="ocr-choice">OCR language
            <select value={ocrLanguage} onChange={e => setOcrLanguage(e.target.value as typeof ocrLanguage)}>
              <option value="eng">English</option><option value="hin">Hindi</option><option value="pan">Punjabi</option>
              <option value="eng+hin+pan">All three</option>
            </select>
          </label>
          <JobList jobs={pendingJobs} onCancel={sourceJobs.cancel} onRetry={sourceJobs.retry} onRemove={sourceJobs.remove}/>
          <div className="source-list">
            {docs.slice(0, 8).map(doc => <button className="source-item" key={doc.id} onClick={() => openSource(doc)}>
              <FileIcon format={doc.format}/><span className="source-meta"><strong>{doc.name}</strong><small><i/> Ready{doc.sample ? ' · Sample' : ''}</small></span>
            </button>)}
            {docs.length > 8 && <button className="text-link" onClick={() => navigate('library')}>View all sources <ChevronRight size={14}/></button>}
            {loaded && !docs.length && <p className="side-empty">No documents uploaded yet.</p>}
          </div>
        </div>
        <div className="side-section history-section" data-guide="history">
          <div className="section-heading"><div className="section-label">Recent chats</div>
            <button className="mini-button" onClick={startChat} title="New conversation" disabled={busy}><Plus size={17}/></button>
          </div>
          {chats.filter(c => c.turns.length).length ? chats.filter(c => c.turns.length).slice(0, 6).map(c =>
            <button key={c.id} className={`history-item ${active?.id === c.id && view === 'ask' ? 'selected' : ''}`}
              disabled={busy} onClick={() => { setActiveId(c.id); navigate('ask'); }}>
              <MessageSquare size={16}/><span>{c.title}</span>
            </button>
          ) : <p className="side-empty">Your conversations will appear here.</p>}
        </div>
      </div>
      <div className="desk-zest-dock desktop-zest-dock" data-zest-dock>
        <span><strong>Zest</strong><small>Your reading companion</small></span>
      </div>
      <div className="sidebar-footer">
        <span className="workspace-avatar"><Layers3 size={19}/></span>
        <span className="workspace-name"><strong>{user?.email || 'Guest workspace'}</strong><small>{user ? 'Private workspace' : 'Sign in to chat'}</small></span>
        <button className="icon-button" onClick={() => setModal('settings')} aria-label="Workspace settings"><Settings2 size={19}/></button>
        {onSignOut && <button className="icon-button" onClick={async () => {
          const error = await onSignOut();
          if (error) setNotice(`Could not sign out: ${error}`);
        }} aria-label="Sign out" title="Sign out"><LogOut size={18}/></button>}
      </div>
    </aside>
    <main className="main">
      <header className="topbar">
        <div className="breadcrumbs">
          <button className="mobile-menu icon-button" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar"><Menu size={21}/></button>
          <span className="crumb-workspace">Workspace</span><ChevronRight size={15}/><strong>{view === 'ask' ? 'Ask documents' : 'Document library'}</strong>
        </div>
        <div className="top-actions">
          {!viewerOpen && <button className="icon-button desk-open-viewer" onClick={() => { setViewerOpen(true); setDeskTab('evidence'); }} aria-label="Open source viewer" title="Open source viewer"><BookOpen size={18}/></button>}
          <span className="status-pill"><i/> {model ? 'Model connected' : 'Local workspace'}</span>
          {!session && <button className="login-button" onClick={onOpenLogin}><LogIn size={16}/> Log in</button>}
          <button className="icon-button top-settings" onClick={() => setDark(!dark)} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>{dark ? <Sun size={19}/> : <Moon size={19}/>}</button>
          <button data-guide="settings" className="icon-button top-settings" onClick={() => setModal('settings')} aria-label="Workspace settings"><Settings2 size={19}/></button>
        </div>
      </header>
      <nav className="desk-mobile-tabs" aria-label="Reading desk views">
        {(['sources', 'conversation', 'evidence'] as const).map(tab => <button key={tab}
          aria-current={deskTab === tab ? 'page' : undefined} onClick={() => setDeskTab(tab)}>
          {tab === 'sources' ? 'Sources' : tab === 'conversation' ? 'Conversation' : 'Evidence'}
        </button>)}
      </nav>
      <section className="desk-mobile-sources">
        <div className="desk-kicker"><span/> Source index</div>
        <h2>Your sources</h2>
        <p className="upload-note">Audio and video use local transcription. Video visuals are not analyzed.</p>
        <label className="ocr-choice">OCR language
          <select value={ocrLanguage} onChange={e => setOcrLanguage(e.target.value as typeof ocrLanguage)}>
            <option value="eng">English</option><option value="hin">Hindi</option><option value="pan">Punjabi</option>
            <option value="eng+hin+pan">All three</option>
          </select>
        </label>
        <button className="desk-add-source" onClick={() => inputRef.current?.click()} disabled={!loaded}><Plus size={16}/> Add source</button>
        {docs.map(doc => <button className="desk-mobile-source" key={doc.id} onClick={() => openSource(doc)}>
          <FileIcon format={doc.format}/><span>{doc.name}</span><ChevronRight size={16}/>
        </button>)}
        <JobList jobs={pendingJobs} onCancel={sourceJobs.cancel} onRetry={sourceJobs.retry} onRemove={sourceJobs.remove}/>
        {!docs.length && <p>No sources yet. Add a document to begin.</p>}
      </section>
      {view === 'ask' ? <>
        <div className="content-scroll">
          <div className="content-inner">
            <section className="desk-heading">
              <div className="desk-kicker"><span/> Sage reading desk</div>
              <h1>{active?.turns.length ? 'Conversation' : 'Ask your documents'}</h1>
              {!active?.turns.length && <p>Read, ask, and follow the evidence in your sources.</p>}
            </section>
            {!active?.turns.length ? <>
              <section className="desk-start" data-guide="suggestions">
                <div className="desk-section-label">Suggested questions</div>
                <p>{sampleOnly ? 'Try a question with the sample sources.' : 'Start with a question about your sources.'}</p>
                <div className="desk-question-list">
                  {(sampleOnly ? suggestions : docs.slice(0, 4).map(d => ({
                    title: `Summarize ${d.name.replace(/\.[^.]+$/, '')}`, label: d.name
                  }))).map((s, index) => <button className="desk-question" key={s.title} onClick={() => void ask(s.title)} disabled={busy}>
                    <span className="question-number">{String(index + 1).padStart(2, '0')}</span>
                    <span>{s.title}</span><ArrowRight size={17}/>
                  </button>)}
                  {!docs.length && <button className="desk-question" onClick={() => inputRef.current?.click()}><CloudUpload size={18}/> Upload your first document <ArrowRight size={17}/></button>}
                </div>
              </section>
            </> : <section className="conversation">
              <div className="conversation-heading"><div><div className="eyebrow"><MessagesSquare size={14}/> Conversation</div><h2>{active.title}</h2></div>
                <button className="secondary-button" onClick={startChat} disabled={busy}><Plus size={16}/> New chat</button>
              </div>
              {active.turns.map(turn => <div className={`turn ${turn.role}`} key={turn.id}>
                <div className="turn-avatar">{turn.role === 'assistant' ? <LeafPet className="chat-pet"/> : 'Y'}</div>
                <div className="turn-body"><div className="turn-label">{turn.role === 'assistant' ? 'Sage' : 'You'} {turn.mode === 'extractive' && <span>· Source excerpts</span>}</div>
                  <div className="turn-text">{renderText(turn)}</div>
                  {!!turn.citations?.length && <div className="citations"><div className="citation-label"><BookOpen size={14}/> Sources</div>
                    {turn.citations.map((c, i) => <button key={c.passageId} className="citation-chip" onClick={() => openSource(c)}><span>{i + 1}</span>{c.name} · {c.location}</button>)}
                  </div>}
                </div>
              </div>)}
              {!busy && !!active.turns.at(-1)?.citations?.length && <div className="followups">
                <span>Follow up</span>
                <button onClick={() => void ask('Explain that in more detail')}>Explain in more detail</button>
                <button onClick={() => void ask('What else do the sources say about this?')}>What else do the sources say?</button>
              </div>}
              {busy && summaryController.current && <div role="status">
                {summaryProgress ? summaryProgress.stage + ' · ' + summaryProgress.completed + '/' + summaryProgress.total : 'Starting summary…'}
                <button className="secondary-button" onClick={() => summaryController.current?.abort()}>Cancel summary</button>
              </div>}
              {busy && <div className="thinking"><LeafPet className="thinking-pet"/> {streamingText ? 'Sage is answering…' : 'Zest is searching your sources…'}</div>}
              {busy && streamingText && <div className="turn assistant"><div className="turn-body"><div className="turn-label">Sage</div><div className="turn-text">{streamingText}</div></div></div>}
              <div ref={endRef}/>
            </section>}
          </div>
        </div>
        <div className="composer-wrap">
          <div className="composer-inner">
            <form className="composer" data-guide="composer" onSubmit={(e: FormEvent) => { e.preventDefault(); void ask(draft); }}>
              <textarea ref={textRef} value={draft} maxLength={4000} onChange={e => setDraft(e.target.value)}
                placeholder={docs.length ? 'Ask a question about your documents…' : 'Upload a document to get started…'}
                aria-label="Ask a question about your documents" rows={2}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(draft); } }}/>
              <div className="composer-tools"><button type="button" className="attach-button" onClick={() => inputRef.current?.click()}><Plus size={17}/> Add source</button>
                <div className="composer-actions">
                <button data-guide="voice" className={`voice-button ${listening ? 'recording' : ''}`} type="button" onClick={toggleVoice}
                  aria-label={listening ? 'Stop voice input' : 'Ask by voice'} title={listening ? 'Stop listening' : 'Ask by voice'}>
                  {listening ? <Square size={16}/> : <Mic size={19}/>}
                </button>
                <button className="send-button" type="submit" disabled={!draft.trim() || busy || !docs.length} aria-label="Send question"><ArrowUp size={20}/></button></div>
              </div>
            </form>
            {listening && <div className="voice-status" role="status">Listening… Your speech will appear in the question box.</div>}
            <div className="composer-foot"><span><ShieldCheck size={14}/> {model ? `Relevant excerpts are sent to ${provider}` : 'Answers use your connected sources'}</span><span className="enter-hint">Enter to send <b>·</b> Shift + Enter for new line</span></div>
          </div>
        </div>
      </> : <div className="content-scroll"><div className="content-inner library">
        <div className="library-heading"><div><div className="eyebrow"><FolderOpen size={14}/> Source management</div><h1>Document library</h1><p>Manage the documents available to your assistant.</p></div>
          <button className="primary-button" onClick={() => inputRef.current?.click()} disabled={uploading}><Plus size={17}/> Upload documents</button></div>
        {docs.some(d => d.sample) && <button className="secondary-button sample-remove" onClick={() => {
          if (confirm('Remove all sample documents from this workspace?')) {
            void updateDocs(docs.filter(d => !d.sample)); setNotice('Sample documents removed.');
          }
        }}><Trash2 size={15}/> Remove sample documents</button>}
        <div className="library-search"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search documents" aria-label="Search documents"/></div>
        <JobList jobs={pendingJobs} onCancel={sourceJobs.cancel} onRetry={sourceJobs.retry} onRemove={sourceJobs.remove}/>
        <div className="library-list">{visibleDocs.map(doc => <div className="library-row" key={doc.id}>
          <button className="library-source" onClick={() => openSource(doc)}><FileIcon format={doc.format}/><span><strong>{doc.name}</strong><small>{doc.format.toUpperCase()} · {doc.passages.length} passages{doc.sample ? ' · Sample' : ''}</small></span></button>
          {embeddings && !doc.passages.every(p => p.embedding?.length && p.embeddingModel === embeddingModel) && <button className="secondary-button" onClick={() => void reindex(doc)}>Index</button>}
          <button className="icon-button" aria-label={`Remove ${doc.name}`} onClick={() => removeSource(doc)}><Trash2 size={17}/></button>
        </div>)}
        {!visibleDocs.length && <p className="side-empty">No documents found.</p>}</div>
      </div></div>}
      <div className="desk-zest-dock mobile-zest-dock" data-zest-dock>
        <span><strong>Zest</strong><small>Your reading companion</small></span>
      </div>
    </main>
    {(viewerOpen || deskTab === 'evidence') && <SourceViewer token={session?.access_token}
      source={selectedSource}
      document={docs.find(d => d.id === (selectedSource && 'documentId' in selectedSource ? selectedSource.documentId : selectedSource?.id)) || null}
      onClose={() => { setViewerOpen(false); setDeskTab('conversation'); }}
      onSelect={setSelectedSource}
    />}
    {guideStep !== null && !modal && <Guide step={guideStep} petPoint={guidePetPoint} onStep={goToGuideStep} onClose={closeGuide}/>}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={16}/></button></div>}
    {modal && <div className="modal-backdrop" onMouseDown={() => setModal(null)}>
      <section className="modal" role="dialog" aria-modal="true" aria-label={modal === 'settings' ? 'Workspace settings' : 'Source details'} onMouseDown={e => e.stopPropagation()}>
        <div className="modal-head"><h2>{modal === 'settings' ? 'Workspace settings' : 'Source details'}</h2><button className="icon-button" onClick={() => setModal(null)} aria-label="Close dialog"><X size={19}/></button></div>
        {modal === 'settings' ? <div className="modal-body">
          <div className="setting-line"><span className="suggestion-icon sage"><Sparkles size={19}/></span><div><strong>Answer engine</strong><p>{model ? `Connected to ${provider} · ${model}` : 'Local source excerpts'}</p></div></div>
          <p>{model ? 'Relevant source excerpts and recent conversation are sent to the configured model to generate answers.' : 'Start Ollama with the configured local model. Keyword retrieval works without it.'}</p>
          <div className="setting-line"><span className="suggestion-icon blue"><ShieldCheck size={19}/></span><div><strong>Storage</strong><p>Documents and chats are stored in this browser.</p></div></div>
          <p>Removing browser data also removes this workspace. See the project README for setup details.</p>
          <button className="secondary-button" onClick={() => { setModal(null); goToGuideStep(0); }}>Replay Zest’s guide</button>
        </div> : selectedSource && <div className="modal-body">
          <div className="source-detail-title"><FileIcon format={'format' in selectedSource ? selectedSource.format : selectedSource.name.split('.').pop() || 'txt'}/><strong>{selectedSource.name}</strong></div>
          {'passages' in selectedSource ? <div className="passage-list">{selectedSource.passages.map(p => <div className="passage" key={p.id}><small>{p.location}</small><p>{p.text}</p></div>)}</div>
            : <div className="passage"><small>{selectedSource.location}</small><p>{selectedSource.text}</p></div>}
          {'passages' in selectedSource && <button className="danger-button" onClick={() => removeSource(selectedSource)}><Trash2 size={16}/> Remove source</button>}
        </div>}
      </section>
    </div>}
  </div>;
}
