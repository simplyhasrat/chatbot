import type { SourceDocument, Passage } from './types';

const uid = () => crypto.randomUUID();

function splitText(text: string, location: string): Passage[] {
  const clean = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const chunks: Passage[] = [];
  for (let start = 0; start < words.length; start += 155) {
    chunks.push({ id: uid(), text: words.slice(start, start + 185).join(' '), location });
    if (start + 185 >= words.length) break;
  }
  return chunks;
}

export type ProcessingStage = 'Extracting' | 'Transcribing' | 'Indexing';
export interface ProcessingOptions {
  signal?: AbortSignal;
  language?: 'eng' | 'hin' | 'pan' | 'eng+hin+pan';
  id?: string;
  onProgress?: (stage: ProcessingStage, completed: number, total: number) => void;
}
function checkCancelled(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Processing cancelled', 'AbortError');
}

export async function readDocument(file: File, options: ProcessingOptions = {}): Promise<SourceDocument> {
  const format = file.name.split('.').pop()?.toLowerCase() || '';
  if (!['pdf', 'docx', 'txt', 'md', 'markdown'].includes(format)) throw new Error('Choose a PDF, DOCX, TXT, or Markdown file.');
  if (file.size > 20 * 1024 * 1024) throw new Error('Files must be 20 MB or smaller.');
  let passages: Passage[] = [];
  const unreadable: string[] = [];
  options.onProgress?.('Extracting', 0, 1);
  checkCancelled(options.signal);
  if (format === 'pdf') {
    const pdfjs = await import('pdfjs-dist');
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() });
    const pdf = await loadingTask.promise;
    let ocr: Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>> | undefined;
    const abort = () => { if (ocr) void ocr.terminate(); void loadingTask.destroy(); };
    options.signal?.addEventListener('abort', abort, { once: true });
    try {
      for (let page = 1; page <= pdf.numPages; page++) {
        checkCancelled(options.signal);
        options.onProgress?.('Extracting', page - 1, pdf.numPages);
        const pdfPage = await pdf.getPage(page);
        const content = await pdfPage.getTextContent();
        let text = content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('');
        if (text.trim().length < 24 && typeof document !== 'undefined') {
          try {
            if (!ocr) {
              const { createWorker } = await import('tesseract.js');
              ocr = await createWorker(options.language || 'eng');
            }
            checkCancelled(options.signal);
            const viewport = pdfPage.getViewport({ scale: 2 });
            const canvas = document.createElement('canvas');
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            const context = canvas.getContext('2d');
            if (!context) throw new Error('Canvas unavailable');
            await pdfPage.render({ canvas, canvasContext: context, viewport }).promise;
            const recognized = (await ocr.recognize(canvas)).data.text;
            if (recognized.trim().length > text.trim().length) text = recognized;
            canvas.width = 0; canvas.height = 0;
          } catch {
            checkCancelled(options.signal);
            unreadable.push('Page ' + page);
          }
        }
        if (!text.trim() && !unreadable.includes('Page ' + page)) unreadable.push('Page ' + page);
        passages.push(...splitText(text, 'Page ' + page).map(p => ({ ...p, page })));
      }
    } finally {
      options.signal?.removeEventListener('abort', abort);
      if (ocr) await ocr.terminate().catch(() => {});
      await loadingTask.destroy().catch(() => {});
    }
  } else if (format === 'docx') {
    const mammoth = await import('mammoth');
    const arrayBuffer = await file.arrayBuffer();
    const input = typeof Buffer !== 'undefined' ? { buffer: Buffer.from(arrayBuffer) } : { arrayBuffer };
    if (typeof DOMParser !== 'undefined') {
      const result = await mammoth.convertToHtml(input);
      const parsed = new DOMParser().parseFromString(result.value, 'text/html');
      let section = 'Document text', paragraph = 0;
      for (const element of Array.from(parsed.body.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li'))) {
        const text = element.textContent?.trim() || '';
        if (!text) continue;
        if (/^H[1-6]$/.test(element.tagName)) section = text;
        paragraph++;
        passages.push(...splitText(text, section + ' · Paragraph ' + paragraph).map(p => ({ ...p, section })));
      }
    } else {
      const result = await mammoth.extractRawText(input);
      passages = splitText(result.value, 'Document text');
    }
  } else {
    const text = await file.text();
    if (format === 'md' || format === 'markdown') {
      const sections = text.split(/(?=^#{1,6}\s)/m).filter(s => s.trim());
      passages = sections.flatMap((section, index) => {
        const heading = section.match(/^#{1,6}\s+(.+)/)?.[1]?.trim() || 'Section ' + (index + 1);
        return splitText(section, heading).map(p => ({ ...p, section: heading }));
      });
    } else passages = splitText(text, 'Document text');
  }
  checkCancelled(options.signal);
  options.onProgress?.('Indexing', 0, 1);
  if (!passages.length) throw new Error('No readable text found. Check the file and OCR language.');
  options.onProgress?.('Indexing', 1, 1);
  return { id: options.id || uid(), name: file.name, format, size: file.size, addedAt: Date.now(), passages, unreadable };
}

const examples = [
  { name: 'Product Overview.md', sections: [
    'Atlas is a shared workspace for planning and tracking projects. Teams use Atlas to organize projects, assign tasks, and monitor progress from a single dashboard.',
    'The core features of Atlas are project boards, task assignments, progress dashboards, and team notifications. Project boards support list and kanban views. Dashboards summarize milestones and overdue tasks.',
    'Atlas is designed for product, design, and engineering teams. Each workspace can contain multiple projects, and members can belong to more than one workspace.'
  ] },
  { name: 'Getting Started.md', sections: [
    'To get started with Atlas, create a workspace, invite your teammates, and create your first project. Select New project from the dashboard and give the project a name.',
    'To invite teammates, open Workspace settings, select Members, and enter their email addresses. Invitations expire after seven days. You can resend an expired invitation from the Members page.',
    'To create a task, open a project board and select Add task. Enter a title, choose an assignee, and optionally set a due date. Tasks can be moved between columns as work progresses.'
  ] },
  { name: 'Security & Access.md', sections: [
    'Atlas has three workspace roles: Admin, Editor, and Viewer. Admins manage workspace settings and members. Editors can create and update projects and tasks. Viewers have read-only access.',
    'Admins can change a member’s role in Workspace settings under Members. Only admins can remove members. At least one admin must remain in each workspace.',
    'Atlas encrypts data in transit using TLS and at rest using AES-256. Workspace access is limited to invited members. Administrators should review membership regularly.'
  ] }
];
export function sampleDocuments(): SourceDocument[] {
  return examples.map((example, i) => ({
    id: `sample-${i}`, name: example.name, format: 'md', size: example.sections.join(' ').length,
    addedAt: 1700000000000 + i, sample: true,
    passages: example.sections.map((text, j) => ({ id: `sample-${i}-${j}`, text, location: `Section ${j + 1}` }))
  }));
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('documind-workspace', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('workspace');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function loadDocuments(userId: string): Promise<SourceDocument[] | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('workspace', 'readwrite');
    const store = transaction.objectStore('workspace');
    const request = store.get(`documents:${userId}`);
    request.onsuccess = () => {
      if (request.result !== undefined) {
        resolve(request.result as SourceDocument[]);
        return;
      }
      const legacy = store.get('documents');
      legacy.onsuccess = () => {
        if (legacy.result !== undefined) {
          store.put(legacy.result, `documents:${userId}`);
          store.delete('documents');
          resolve(legacy.result as SourceDocument[]);
          return;
        }
        if (userId === 'guest') {
          resolve(undefined);
          return;
        }
        const guest = store.get('documents:guest');
        guest.onsuccess = () => {
          if (guest.result !== undefined) {
            store.put(guest.result, `documents:${userId}`);
            store.delete('documents:guest');
          }
          resolve(guest.result as SourceDocument[] | undefined);
        };
        guest.onerror = () => reject(guest.error);
      };
      legacy.onerror = () => reject(legacy.error);
    };
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error); };
  });
}
export async function saveDocuments(documents: SourceDocument[], userId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('workspace', 'readwrite');
    transaction.objectStore('workspace').put(documents, `documents:${userId}`);
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error); };
  });
}
