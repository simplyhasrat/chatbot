import { useEffect, useRef, useState } from 'react';
import { readDocument, type ProcessingOptions, type ProcessingStage } from './documents';
import type { SourceDocument } from './types';
import { isMediaFile, transcribeDocument } from './media';
import { embedDocument } from './semantic';

export type JobStatus = 'Queued' | 'Uploading' | ProcessingStage | 'Ready' | 'Failed' | 'Cancelled';
export interface SourceJob {
  id: string;
  owner: string;
  file: File;
  status: JobStatus;
  completed: number;
  total: number;
  language: NonNullable<ProcessingOptions['language']>;
  error?: string;
}
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('sage-processing-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('jobs', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('jobs', mode);
    const request = operation(tx.objectStore('jobs'));
    tx.oncomplete = () => { db.close(); resolve(request.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}
export const getSourceJob = (id: string) => transact('readonly', s => s.get(id) as IDBRequest<SourceJob | undefined>);
export const deleteSourceJob = (id: string) => transact('readwrite', s => s.delete(id));
const putJob = (job: SourceJob) => transact('readwrite', s => s.put(job));
const allJobs = () => transact('readonly', s => s.getAll() as IDBRequest<SourceJob[]>);

export function useSourceJobs(owner: string, enabled: boolean, onReady: (doc: SourceDocument) => Promise<void>, onError: (message: string) => void, token?: string, embeddings = false, embeddingModel = 'bge-m3') {
  const [jobs, setJobs] = useState<SourceJob[]>([]);
  const [loadedOwner, setLoadedOwner] = useState('');
  const [wake, setWake] = useState(0);
  const current = useRef<{ id: string; controller: AbortController } | null>(null);
  const callbacks = useRef({ onReady, onError });
  callbacks.current = { onReady, onError };
  function save(job: SourceJob, persist = true) {
    if (persist) void putJob(job).catch(() => callbacks.current.onError('Could not save processing progress.'));
    setJobs(prev => prev.some(j => j.id === job.id) ? prev.map(j => j.id === job.id ? job : j) : [...prev, job]);
  }
  useEffect(() => {
    let live = true;
    setLoadedOwner('');
    setJobs([]);
    if (enabled) void allJobs().then(rows => {
      if (!live) return;
      const restored = rows.filter(j => j.owner === owner).map(j =>
        ['Uploading', 'Extracting', 'Transcribing', 'Indexing'].includes(j.status)
          ? { ...j, status: 'Queued' as const, completed: 0 } : j);
      setJobs(restored); setLoadedOwner(owner);
    }).catch(() => { if (live) callbacks.current.onError('Could not load processing jobs.'); });
    return () => { live = false; current.current?.controller.abort(); current.current = null; };
  }, [owner, enabled]);

  useEffect(() => {
    if (loadedOwner !== owner || current.current) return;
    const job = jobs.find(j => j.owner === owner && j.status === 'Queued');
    if (!job) return;
    const controller = new AbortController();
    current.current = { id: job.id, controller };
    let latest = job;
    const progress = (status: JobStatus, completed: number, total: number) => {
      if (controller.signal.aborted) return;
      const changedStage = latest.status !== status;
      latest = { ...latest, status, completed, total };
      save(latest, changedStage);
    };
    void (async () => {
      try {
        progress('Uploading', 0, 1);
        await putJob(latest);
        const options: ProcessingOptions = { id: job.id, signal: controller.signal, language: job.language, onProgress: progress };
        const work = isMediaFile(job.file.name) ? transcribeDocument(job.file, token, options) : readDocument(job.file, options);
        const cancelled = new Promise<never>((_, reject) => controller.signal.addEventListener('abort', () => reject(new DOMException('Cancelled', 'AbortError')), { once: true }));
        let doc = await Promise.race([work, cancelled]);
        if (controller.signal.aborted) return;
        if (embeddings && token) {
          progress('Indexing', 0, 1);
          doc = await embedDocument(doc, token, controller.signal, embeddingModel);
        }
        if (controller.signal.aborted) return;
        await callbacks.current.onReady(doc);
        progress('Ready', 1, 1);
      } catch (error) {
        if (!controller.signal.aborted) {
          latest = { ...latest, status: 'Failed', error: error instanceof Error ? error.message : 'Processing failed.' };
          save(latest);
        }
      } finally {
        if (current.current?.controller === controller) current.current = null;
        setWake(n => n + 1);
      }
    })();
  }, [jobs, loadedOwner, owner, wake, token, embeddings, embeddingModel]);

  async function enqueue(files: File[], language: SourceJob['language']) {
    for (const file of files) {
      const job: SourceJob = { id: crypto.randomUUID(), owner, file, status: 'Queued', completed: 0, total: 1, language };
      try { await putJob(job); setJobs(prev => [...prev, job]); }
      catch { callbacks.current.onError('Could not save the uploaded file.'); }
    }
  }
  function cancel(job: SourceJob) {
    if (current.current?.id === job.id) current.current.controller.abort();
    save({ ...job, status: 'Cancelled', error: undefined });
  }
  function retry(job: SourceJob) { save({ ...job, status: 'Queued', completed: 0, total: 1, error: undefined }); }
  function remove(id: string) {
    if (current.current?.id === id) current.current.controller.abort();
    setJobs(prev => prev.filter(j => j.id !== id));
    void deleteSourceJob(id).catch(() => callbacks.current.onError('Could not remove the stored file.'));
  }
  return { jobs, enqueue, cancel, retry, remove };
}
