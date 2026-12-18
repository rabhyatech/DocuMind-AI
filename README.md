# DocuMind AI

DocuMind AI keeps a PDF on your computer, extracts its text, and answers questions from that text. Summaries, key insights, and document comparisons use the same local model. Citations point back to a page.

Author: Rabhya Tyagi

## Problem

Reading a long PDF to answer one question, write a summary, or see what changed between two files is slow, and pasting the file into a hosted chat sends it off the machine. DocuMind AI does that work locally: the PDF, the database, and the model stay on the computer that is running the app.

## Features

- Upload a PDF, extract page text, and store the file, pages, and overlapping chunks in SQLite.
- Embed chunks locally and retrieve the closest passages for a question.
- Chat with selected PDFs through Ollama. Answers keep only citations that match the retrieved text.
- Summarize one PDF in page batches that cover the extractable document, then write an overview, major topics, structured sections, and takeaways with page citations. Saved summaries from the earlier pipeline are ignored and rebuilt.
- List key insights as distinct concepts and takeaways, dropping repeated quotes and incomplete sentences. The page shows whether the text was generated now or loaded from an earlier local result.
- Compare two ready PDFs from their local summaries, in bounded batches. The page shows progress. A shared concept is kept only when both cited quotes support that same concept. A difference is kept only when both notes discuss the same topic and the two quotes disagree about that topic. Same-topic statements that can both be true are not differences. A topic found in only one note is listed as unique information for that document. If no grounded contrast remains, the Differences section stays empty and says that no grounded difference was found. A unique claim is dropped when its quote does not support the class or topic it names. A failed generation returns an error and does not invent a comparison. A finished result is labeled as generated or saved local AI output.
- Save conversations in SQLite. Chat History is one list with reopen, rename, delete, timestamps, and document names. The same saved chats are not listed a second time under a separate Workspace conversations heading. Workspace still has its own history panel for the open chat.
- Field notes.pdf is a built-in demonstration. Its suggested questions do not call a model.
- Empty, scanned, and encrypted PDFs are stored with a status instead of invented text. A file that is not a PDF is rejected.

## Stack

Verified in this workspace while preparing this file:

| Tool | Version |
| --- | --- |
| Node.js | 24.16.0 |
| npm | 11.13.0 |
| Python | 3.12.16 |

Package versions declared in the repo:

| Package | Version |
| --- | --- |
| React | 19.3.1 |
| Vite | 8.4.4, reported by `npm run build` |
| TypeScript | 7.0.2 |
| Tailwind CSS | 4.3.5 |
| FastAPI | 0.168.1 |
| Uvicorn | 0.58.0 |
| PyMuPDF | 2.2 |
| sentence-transformers | 6.3.0 |

The local model is Ollama `qwen2.5:3b`. Embeddings use `sentence-transformers/all-MiniLM-L6-v2`. Gemini stays off unless `GEMINI_ENABLED` is set.

## Architecture

```mermaid
flowchart LR
  browser["Browser · Vite on 5173"]
  api["FastAPI on 8000"]
  files["PDF files"]
  db[("SQLite")]
  embed["MiniLM embeddings"]
  ollama["Ollama qwen2.5:3b"]

  browser --> api
  api --> files
  api --> db
  api --> embed
  api --> ollama
```

The browser never talks to Ollama directly. The API checks Ollama with `GET /api/tags` for the Local AI indicator. That check does not generate text.

## RAG pipeline

```mermaid
flowchart TD
  upload["Upload PDF"]
  extract["Extract page text"]
  chunk["Overlap chunks"]
  vectors["Embed chunks"]
  ask["Question"]
  top["Top 5 passages"]
  prompt["Prompt with the passages marked untrusted"]
  model["Ollama qwen2.5:3b"]
  cites["Keep quotes that appear in the passages"]

  upload --> extract --> chunk --> vectors
  ask --> top
  vectors --> top
  top --> prompt --> model --> cites
```

Summary reads every extractable page in batches that fit a 4096-token context, writes a short note for each batch, then asks the model for a final overview. Comparison uses those summaries so both PDFs can be covered without sending every chunk in one prompt. If a later batch fails after some text is already accepted, the result is labeled incomplete. If generation fails before any usable text is kept, the API returns an error status and the page does not invent a result. A truncated model reply is repaired only when the kept JSON objects still parse; otherwise nothing is shown as a comparison.

Chat retrieves the top 5 chunks by cosine similarity of normalized embeddings. If Ollama is down, the API returns those passages with status `ollama_down`.

## Local install and startup

Run all three on the same computer. Nothing here buys hosting or turns on billing.

Ollama, once:

```bash
ollama serve
ollama pull qwen2.5:3b
```

The default address is `http://127.0.0.1:11434`.

Backend, from `backend/`:

```bash
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Health check: http://127.0.0.1:8000/health

Frontend, from `frontend/` in a second terminal:

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://127.0.0.1:5173

Production build, from `frontend/`:

```bash
npm run build
```

## Environment

Copy the examples. Do not commit `.env`.

`backend/.env`

| Variable | Role |
| --- | --- |
| `OLLAMA_BASE_URL` | Local Ollama. Only `http://127.0.0.1` or `http://localhost` is accepted. |
| `OLLAMA_MODEL` | Chat model. Default `qwen2.5:3b`. Summary and comparison always use `qwen2.5:3b`. |
| `GEMINI_ENABLED` | Leave empty. `1`, `true`, `yes`, or `on` would turn Gemini on. |
| `GEMINI_API_KEY` | Unused while Gemini is off. Leave empty. |
| `GEMINI_MODEL` | Primary Gemini model, used only when Gemini is enabled. |
| `GEMINI_FALLBACK_MODEL` | One fallback if the primary Gemini call is unavailable. |
| `GEMINI_MAX_OUTPUT_TOKENS` | Cap for a Gemini reply. |
| `SUPABASE_URL` | Unused. Leave empty. |
| `SUPABASE_ANON_KEY` | Unused. Leave empty. |
| `SUPABASE_SERVICE_ROLE_KEY` | Unused. Leave empty. |
| `CORS_ORIGINS` | Browser origins allowed to call the API. |

`frontend/.env`

| Variable | Role |
| --- | --- |
| `VITE_API_URL` | API origin, `http://127.0.0.1:8000`. |
| `VITE_SUPABASE_URL` | Unused. Leave empty. |
| `VITE_SUPABASE_ANON_KEY` | Unused. Leave empty. |

The upload limit is 20 MB per file in code. The database directory defaults to `backend/data/`.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | API status, plus `ollama` of `ready`, `missing`, or `down`, and the chat model name. |
| GET | `/api/documents` | List stored PDFs. |
| POST | `/api/documents/upload` | Store one or more PDFs. |
| GET | `/api/documents/{id}` | One PDF record. |
| GET | `/api/documents/{id}/file` | The PDF bytes. |
| DELETE | `/api/documents/{id}` | Delete the PDF, its text, and its embeddings. |
| POST | `/api/retrieve` | Top passages for a query and document ids. |
| POST | `/api/chat` | Answer from retrieved passages. |
| POST | `/api/summary` | Summarize one document. |
| GET | `/api/summary/progress` | Current summary step for one document. |
| POST | `/api/insights` | Concepts and takeaways for one document. |
| POST | `/api/compare` | Compare two documents. |
| GET | `/api/compare/progress` | Current comparison step for two documents. |
| GET | `/api/conversations` | Saved chats, newest first. |
| POST | `/api/conversations` | Create a chat. |
| GET | `/api/conversations/{id}` | One chat with messages and citations. |
| PATCH | `/api/conversations/{id}` | Rename, or replace selected document ids. |
| POST | `/api/conversations/{id}/messages` | Append messages. |
| DELETE | `/api/conversations/{id}` | Delete a chat. |

## Tests

From `backend/`, with the virtualenv active:

```bash
PYTHONPATH=. pytest -q
```

From `backend/`, `PYTHONPATH=.` is required if `pytest` cannot import `app`.

The suite uses temporary databases. It does not need a live Gemini key. Chat, summary, and comparison tests stub the model. They cover upload, extraction, storage, deletion, invalid and empty PDFs, scanned and encrypted PDFs, retrieval, citation checks, out-of-context answers, Ollama-down passages, bounded summary batches, incomplete summary and comparison labels, truncated JSON repair, insight de-duplication, later-page comparison coverage, shared-concept quotes, dropped differences whose quotes do not disagree, dropped unique claims that name a missing class, and chat history across a new API client.

A live check on this computer used `JAVA_UNIT2.pdf` (143 pages) and `Java_Unit3_Notes.pdf` (55 pages). The 55-page summary cited pages 3, 8, 17, 22, 31, 37, 42, and 53. The 143-page summary cited pages 1, 17, 40, 72, 124, and 131. Both summaries returned complete sentences, an overview, major topics, structured sections, and short takeaways. Key insights were distinct from the section paragraphs and cited later pages as well as early pages.

A later comparison of those two files returned status `ready` with source `generated` in 180 seconds. It kept 8 similarities, including servlet, MVC, and DispatcherServlet, and each similarity had a quote from both notes that named that same concept. Differences was empty. The compare page said “No grounded difference was found between these two documents.” A preference for Thymeleaf over JSP can be true at the same time as support for both JSP and Thymeleaf views, and a JDBC `close()` note can be true at the same time as Spring JDBC removing repeated code, so those pairs were not kept. Unique items were multithreading, TreeSet, BufferedInputStream, and HashMap in the first note, and BeanFactory, IoC, lazy loading, and RestTemplate in the second. Every displayed citation matched text on the cited page. This comparison returned no important-changes items. A BufferedInputStream quote that does not also name ByteArrayOutputStream is not used to claim both classes.

No screenshots were captured for this README.

## Limitations

- This copy is for one computer. There is no account, no shared library, and no hosted URL. Hosting was not purchased and billing was not enabled.
- Data stays in `backend/data/` on that computer. Copying the project without that folder does not copy the PDFs or the chats.
- Scanned pages are not read. There is no OCR.
- The answer model context used by summary and comparison is 4096 tokens. A long PDF is processed in batches. An incomplete label means a later batch did not finish.
- `qwen2.5:3b` can miss a relationship. Comparison keeps a shared concept only when both cited quotes support that same concept, and it keeps a citation only when the quote is on the cited page. Some extracted quotes are short or clipped by the PDF text.
- This comparison lists representative shared topics and one-sided topics. It does not list every topic in either PDF, and this run returned no important-changes items and no grounded difference. A same-topic mention is omitted from Differences when the two quotes do not disagree.
- A long comparison or summary can take several minutes because each batch is a separate local generation.
- Chat sees the top 5 retrieved chunks, not every page.
- Field notes.pdf answers are scripted. Other text on that demonstration file is stored as a note and is not sent to Ollama.
- Gemini and Supabase settings are present and unused in the default setup.
- The Local AI indicator reflects Ollama's tag list. It does not prove that a later generation will succeed.

## Future improvements

- OCR for scanned pages.
- A larger local context when the installed model can serve it.
- Optional sign-in if more than one person uses the same library.
- A hosted build only if someone later chooses a host. This repository does not deploy one.

## Repository

- GitHub: https://github.com/rabhyatech/DocuMind-AI.git
- Cursor Origin: https://origin.cursor.com/git/tyagirabhya2727/DocuMind-AI.git
