import { mkdtemp, writeFile, readFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
export async function transcribeMedia(req, res, env, send) {
  const key = env.OPENAI_API_KEY?.trim();
  if (!key) return send(res, 503, { error: 'Media transcription requires an OpenAI transcription configuration.' });
  let folder;
  const cancelled = new AbortController();
  res.once('close', () => cancelled.abort());
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 20 * 1024 * 1024) return send(res, 413, { error: 'Files must be 20 MB or smaller.' });
      chunks.push(chunk);
    }
    folder = await mkdtemp(join(tmpdir(), 'sage-media-'));
    const input = join(folder, 'input-media');
    await writeFile(input, Buffer.concat(chunks));
    await run('ffmpeg', ['-v', 'error', '-i', input, '-vn', '-ac', '1', '-ar', '16000',
      '-b:a', '64k', '-f', 'segment', '-segment_time', '600', '-reset_timestamps', '1', join(folder, 'part-%04d.mp3')], { timeout: 600000, signal: cancelled.signal });
    const parts = (await readdir(folder)).filter(f => /^part-\d+\.mp3$/.test(f)).sort();
    if (!parts.length) throw new Error('No audio track was found.');
    const segments = [];
    let offset = 0;
    for (const part of parts) {
      const form = new FormData();
      const bytes = await readFile(join(folder, part));
      form.append('file', new Blob([bytes], { type: 'audio/mpeg' }), part);
      form.append('model', env.TRANSCRIPTION_MODEL || 'gpt-4o-transcribe-diarize');
      form.append('response_format', 'diarized_json');
      form.append('chunking_strategy', 'auto');
      const response = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: form, signal: AbortSignal.any([cancelled.signal, AbortSignal.timeout(600000)]) });
      if (!response.ok) throw new Error('The transcription provider could not process this recording.');
      const result = await response.json();
      if (!Array.isArray(result.segments)) throw new Error('The provider did not return speaker segments.');
      for (const segment of result.segments) {
        if (typeof segment.text === 'string') segments.push({ text: segment.text, start: offset + Number(segment.start || 0),
          end: offset + Number(segment.end || 0), speaker: 'Part ' + (Math.floor(offset / 600) + 1) + ' · ' + String(segment.speaker || 'Unknown') });
      }
      offset += 600;
    }
    return send(res, 200, { segments });
  } catch (error) {
    return send(res, 422, { error: error?.code === 'ENOENT' ? 'FFmpeg is required for media processing.' : (error?.message || 'Transcription failed.') });
  } finally {
    if (folder) await rm(folder, { recursive: true, force: true }).catch(() => {});
  }
}
