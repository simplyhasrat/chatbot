import type { ProcessingOptions } from './documents';
import type { SourceDocument } from './types';

export function timestamp(seconds: number) {
  const n = Math.max(0, Math.floor(seconds));
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60].map(x => String(x).padStart(2, '0')).join(':');
}
export async function transcribeDocument(file: File, token: string | undefined, options: ProcessingOptions): Promise<SourceDocument> {
  if (!token) throw new Error('Log in to transcribe audio or video.');
  if (file.size > 20 * 1024 * 1024) throw new Error('Files must be 20 MB or smaller.');
  options.onProgress?.('Transcribing', 0, 1);
  const response = await fetch('/api/transcribe', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: file, signal: options.signal });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Transcription failed.');
  const segments = result.segments as { text: string; start: number; end: number; speaker: string }[];
  if (!Array.isArray(segments) || !segments.length) throw new Error('No speech was found in this recording.');
  options.onProgress?.('Indexing', 0, 1);
  const passages = segments.filter(s => s.text.trim()).map(s => ({
    id: crypto.randomUUID(), text: s.text.trim(), start: s.start, end: s.end, speaker: s.speaker,
    location: timestamp(s.start) + ' · ' + s.speaker
  }));
  options.onProgress?.('Indexing', 1, 1);
  return { id: options.id || crypto.randomUUID(), name: file.name, format: file.name.split('.').pop()!.toLowerCase(),
    size: file.size, addedAt: Date.now(), passages };
}
export const isMediaFile = (name: string) => /\.(mp3|wav|m4a|mp4|mov|webm)$/i.test(name);
