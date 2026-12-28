import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const script = fileURLToPath(new URL('../scripts/transcribe-local.py', import.meta.url));
export async function transcribeMedia(req, res, env, send) {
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
    const input = join(folder, 'input-media'), audio = join(folder, 'audio.wav');
    await writeFile(input, Buffer.concat(chunks));
    await run('ffmpeg', ['-v', 'error', '-i', input, '-vn', '-ac', '1', '-ar', '16000', audio],
      { timeout: 600000, signal: cancelled.signal });
    const { stdout } = await run(env.SAGE_PYTHON || 'python3',
      [script, audio, '--model', env.WHISPER_MODEL || 'small'],
      { timeout: 3600000, maxBuffer: 20 * 1024 * 1024, signal: cancelled.signal });
    return send(res, 200, JSON.parse(stdout.trim().split('\n').at(-1)));
  } catch (error) {
    if (!res.destroyed) return send(res, 422, { error: error?.code === 'ENOENT'
      ? 'Install FFmpeg and the local Python transcription dependencies.'
      : 'Local transcription failed. Check the Python environment and model installation.' });
  } finally {
    if (folder) await rm(folder, { recursive: true, force: true }).catch(() => {});
  }
}
