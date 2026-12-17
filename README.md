# DocuMind AI

DocuMind AI has a Vite + React + TypeScript frontend and a FastAPI backend.

The backend stores uploaded PDFs on this computer, extracts text with PyMuPDF, and keeps page text and overlapping chunks in SQLite. RAG, embeddings, authentication, and model calls are not implemented. Workspace chat stays a labeled demonstration for Field notes.pdf.

## Prerequisites

- Node.js 22.24.0
- npm 10.9.9
- Python 3.12.3, including the `venv` module (`python3.12-venv` on Debian/Ubuntu)

## Environment

Copy the examples. Leave secrets empty until a later change adds the features that read them. Do not commit real `.env` files.

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

## Run

Backend, from `backend/`:

```bash
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Health check: http://127.0.0.1:8000/health

Document upload: `POST /api/documents/upload` (one or many PDFs, 20 MB each). List, read, download, and delete live under `/api/documents`. Uploaded files and `backend/data/` stay out of git.

```json
{"status":"ok"}
```

Frontend, from `frontend/` in a second terminal:

```bash
npm install
npm run dev
```

Dev server: http://localhost:5173

Production build, from `frontend/`:

```bash
npm run build
```

## Versions

Verified with these tools and packages:

| Tool or package | Version |
| --- | --- |
| Node.js | 22.24.0 |
| npm | 10.9.9 |
| Python | 3.12.3 |
| Vite | 8.4.4 |
| React | 19.3.1 |
| TypeScript | 7.0.2 |
| Tailwind CSS | 4.3.5 |
| @tailwindcss/vite | 4.3.5 |
| lucide-react | 1.93.0 |
| framer-motion | 15.0.3 |
| FastAPI | 0.168.1 |
| Uvicorn | 0.58.0 |
| pydantic-settings | 2.16.4 |

The frontend was scaffolded with `create-vite` 9.4.1 (`react-ts`).

## Repository

https://origin.cursor.com/git/tyagirabhya2727/DocuMind-AI.git
