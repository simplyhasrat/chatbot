# Sage

A Vite, React and TypeScript reading workspace for asking questions about documents and recordings.

## Quick start on macOS

Sage uses free local AI models through Ollama. Model downloads need internet
access and disk space. Running models uses your computer's memory and CPU/GPU.

Install Node.js 22 or newer, Homebrew, Ollama and FFmpeg, then run these commands
from the Sage project folder containing `package.json`.

```sh
brew install ollama ffmpeg
npm install
```

Start Ollama in a separate terminal if it is not already running.

```sh
ollama serve
```

Download the local models in another terminal.

```sh
ollama pull qwen2.5:7b
ollama pull bge-m3
```

For audio and video transcription, install the Python dependencies in a
virtual environment.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r scripts/requirements-transcription.txt
```

Start Sage from the same activated terminal.

```sh
npm run dev -- --port 3001
```

Open http://127.0.0.1:3001/#workspace. The landing page is at the root URL.
Sign in to use generated summaries and answers. Try a sample source or upload
a document, open **Summarize**, choose a format and select **Generate summary**.

To enable local vector search, set `OLLAMA_EMBEDDINGS=1` and
`OLLAMA_EMBEDDING_MODEL=bge-m3` in the server environment, then restart Sage.
Use **Index** in Document library for existing sources. Keyword search works
without the embedding model.

For a production build use `npm run build`, followed by `npm start`.

## Source processing

PDF, DOCX, TXT and Markdown files are extracted in the browser. PDF pages with little text are rendered and passed to Tesseract.js. Choose English, Hindi, Punjabi or all three in the source panel. OCR downloads language and worker assets on first use.

MP3, WAV, M4A, MP4, MOV and WebM use local FFmpeg and Python transcription. Speaker labels are approximate. Video visuals are not analyzed.

Uploads are limited to 20 MB each. The browser stores originals and processing jobs in IndexedDB. Jobs can be cancelled, retried or removed. An interrupted job restarts when the workspace is reopened. Processing requires an open workspace.

## Search and answers

Ollama provides local answers, reranking and optional embeddings. Download
`qwen2.5:7b` and `bge-m3` with Ollama. To use vectors, set
`OLLAMA_EMBEDDINGS=1` and `OLLAMA_EMBEDDING_MODEL=bge-m3` in the
server environment. Reindex existing sources when changing embedding models.
Keyword retrieval works without a local model.

Citations open the source passage, PDF page or recording timestamp. PDF
highlights require a matching text layer. Scanned pages show extracted text.

Short, Detailed, Key points and Chapters use local model summaries. Sage
summarizes every chunk, combines the results and reports failures. Summaries
are cached in the browser. You can also request a full-source summary in chat.
Local AI requires disk space, memory and compute.

## Evaluation

```sh
npm test
npx supabase test db
node evaluation/run.mjs
```

The database test suite checks owner isolation for the Supabase tables and originals bucket. It requires a running local Supabase stack. The evaluation uses a small synthetic English, Hindi and Punjabi set; it measures local retrieval recall, passage citation precision and abstention, not generated claim accuracy or real transcription quality.

## Deployment status

The initial Supabase schema migration is applied to the configured project. A follow-up migration adds owner-scoped table grants and RLS policies plus owner- and source-bound policies for the private originals bucket; that follow-up has not been applied to the project. Cloud CRUD and a persistent server job queue are not implemented, so Sage still stores sources, vectors and conversations in the browser. Guest documents and chats are not silently transferred to signed-in accounts; legacy unscoped browser data is left untouched. Local model output, OCR on representative scans, media alignment and multilingual quality require validation with real source material before production use.

## Local model summaries

Summaries use Ollama on the same machine as the Sage server at port 11434.
Install Ollama, start it, and download the model with `ollama pull qwen2.5:7b`.
Set `OLLAMA_MODEL` to another installed model if desired. The model download
requires disk space and inference uses your machine's memory and compute.
Summaries require a signed-in workspace. The summary flow sends source text to
the local Ollama process. Answers and embeddings also use Ollama locally.

### Free local transcription

Audio and video transcription uses FFmpeg, faster-whisper and Resemblyzer.
Install FFmpeg and create a Python environment with
`python3 -m pip install -r scripts/requirements-transcription.txt`.
Point `SAGE_PYTHON` at that environment's Python executable if needed.
The Whisper model downloads on first use. Speaker labels are approximate
clusters and may be incorrect, especially for short or overlapping speech.
Video visuals are not analyzed. No paid transcription API is used.
