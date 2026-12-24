# Sage

A local document question-answering workspace built with React, TypeScript, and Vite.

## Run

Requires Node.js 22 or newer.

```sh
npm install
npm run dev
```

Open http://127.0.0.1:3000. Three clearly labeled sample documents are included for exploration. Remove them from Document library when you are ready to use your own sources.

## Git and terminal in VS Code

Open `Sage.code-workspace` in VS Code to use the project workspace. On macOS you can open it from the project folder with:

```sh
open -a "Visual Studio Code" Sage.code-workspace
```

The integrated terminal opens in the project folder using zsh on macOS. Use **Terminal → Run Task** to start the dev server, build, install dependencies, or view Git status. The Source Control panel uses this project’s Git repository.

For regular Git work, the terminal supports the usual commands:

```sh
git status -sb
git pull
git add <file>
git commit -m "Describe the change"
git push
```

The local Git identity uses your existing configured name and email. The `.env` file is ignored by Git.

## Upload and ask

Upload PDF, DOCX, TXT, or Markdown files, up to 20 MB each, using the upload area or drag and drop. Text is extracted in the browser and split into overlapping passages. PDF citations include page numbers. Scanned PDFs require OCR before upload.

Ask a question or select a suggestion. The app ranks passages using lexical relevance and displays clickable citations. Without a model key, it returns matching source sentences. This local mode is extractive and can miss paraphrased questions.

Documents and extracted passages are saved in IndexedDB. Chat history is saved in localStorage. Both are specific to the browser and origin. Clearing browser data removes them. Original files are not retained.

## Optional generated answers

Copy `.env.example` to `.env` and set `OPENAI_API_KEY` or `DEEPSEEK_API_KEY`. Optionally set `OPENAI_MODEL` or `DEEPSEEK_MODEL`. If both keys are set, OpenAI is selected by default. Set `AI_PROVIDER=deepseek` or `AI_PROVIDER=openai` to choose explicitly. Restart the server. Keys stay on the server. The app sends the question, relevant excerpts, and up to four recent turns to the selected provider for an answer. Provider usage may incur charges. Review your data handling requirements before enabling this.

The server binds to the loopback interface. This is a single-user local application without authentication. Add authentication, authorization, rate limiting, and appropriate data protections before exposing it to other users.

## Build and verify

```sh
npm run build
npm test
npm start
```

The production server serves the built app and its local API. `npm run preview` also supports the API for local preview.
