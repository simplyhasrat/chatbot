# Sage

A Vite, React and TypeScript reading workspace for asking questions about documents and recordings.

## Run locally

Use Node.js 22 or newer.

```sh
npm install
npm run dev -- --port 3001
```

Open http://127.0.0.1:3001/#workspace. The landing page is at the root URL. The workspace includes sample sources.

```sh
npm run build
npm start
```

## Source processing

PDF, DOCX, TXT and Markdown files are extracted in the browser. PDF pages with little text are rendered and passed to Tesseract.js. Choose English, Hindi, Punjabi or all three in the source panel. OCR downloads language and worker assets on first use.

MP3, WAV, M4A, MP4, MOV and WebM files use FFmpeg and the OpenAI transcription API. FFmpeg must be available on the server's PATH. The default diarization model is `gpt-4o-transcribe-diarize`. Its announced retirement date is February 26, 2027. The `TRANSCRIPTION_MODEL` option can select a compatible replacement. Speaker labels are local to each ten-minute part. Video visuals are not analyzed.

Uploads are limited to 20 MB each. The browser stores originals and processing jobs in IndexedDB. Jobs can be cancelled, retried or removed. An interrupted job restarts when the workspace is reopened. Processing requires an open workspace.

## Search and answers

When OpenAI embeddings are available, new sources are indexed with `text-embedding-3-small`. Existing sources can be indexed from Document library. Search combines keyword and vector rankings, then uses the configured answer model to rerank candidates. Without embeddings, Sage uses local keyword retrieval.

Generated answers stream when a model is available. Citations open the source passage, PDF page or recording timestamp. PDF highlights are available for text that matches the original text layer. Scanned pages have an extracted passage alongside the rendered page.

The source viewer offers Short, Detailed, Key points and Chapters summaries. These are extractive summaries built from all readable sections and cached locally. Unreadable pages are listed.

The existing Supabase login and model configuration are used by the application. OpenAI usage can incur charges for embeddings, transcription and generation. Source text and recordings are sent to the configured providers for those features.

## Evaluation

```sh
node --test tests/documents.test.mjs tests/retrieval.test.mjs tests/summaries.test.mjs
node evaluation/run.mjs
```

The evaluation uses a small synthetic English, Hindi and Punjabi set. It measures local retrieval recall, passage citation precision and abstention. It does not measure generated claim accuracy or real transcription quality.

## Deployment status

This implementation stores sources, vectors and conversations in the browser. It does not yet sync them across devices or run a persistent server job queue. A Supabase schema migration is prepared in `supabase/migrations/`; it enables pgvector and row-level security, creates a private originals bucket, and defines the cloud data tables. It has not been applied to a project, and it intentionally contains no access policies. Cloud CRUD, per-user database and Storage policies, and the background worker remain separate work requiring a security review. Live provider calls, OCR on representative scans, media alignment and multilingual quality require validation with real source material before production use.
