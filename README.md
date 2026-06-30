# Marsh Warden - Full-Stack RAG Chatbot

Marsh Warden is a Sri Lankan wetland conservation and environmental policy assistant. It uses a retrieval-augmented generation pipeline to answer questions from indexed PDF documents with citations and source evidence.

The current application uses one response path: **Fast Adaptive**. All questions use the fast retrieval path, while the answer depth adapts to the prompt. Direct questions get concise answers; prompts such as `what are`, `how many`, `describe`, `informative`, `list`, `compare`, and `steps` receive fuller structured answers.

## Current Stack

- **Backend:** Flask API with CORS, session handling, SSE streaming, feedback logging, and index refresh endpoints
- **Frontend:** React + Vite chat UI with Firebase Google sign-in, guest access, source evidence panel, documentation panel, and feedback controls
- **LLM:** Gemini 2.5 Flash through `google-generativeai`
- **Embeddings:** `BAAI/bge-base-en-v1.5`
- **Semantic retrieval:** FAISS cosine search
- **Keyword retrieval:** BM25
- **Fusion:** Reciprocal Rank Fusion across multi-query variants
- **Reranking:** `cross-encoder/ms-marco-MiniLM-L-6-v2`
- **Quality controls:** relevance filtering, citation extraction, evidence summaries, semantic cache, query logs

## Project Structure

```text
marsh-warden/
  backend/
    app.py                    Flask API and session routes
    rag_pipeline2.py          Main RAG pipeline
    gemini_tools.py           Gemini native function-calling tools
    rag_enhanced/             Modular query, retrieval, cache, quality, logging helpers
    requirements.txt          Backend dependencies
    pdf_index_enhanced*.pkl   Existing PDF indexes
    logs/                     Query and feedback logs
  docs/
    chatbot_prompt_guide.md   Prompting guide for users
  frontend/
    src/App.jsx               Main React UI
    src/Login.jsx             Google sign-in and guest access view
    src/auth.js               Firebase auth and guest session helpers
    package.json
  Introduction_and_Objective.md
  README.md
```

## Key Features

- Fast Adaptive answer mode only
- Query normalization and intent detection
- Up to five query variants for retrieval
- Parallel hybrid retrieval using FAISS and BM25
- RRF fusion and cross-encoder reranking
- Relevance filtering at threshold `0.60`
- Adjacent chunk expansion for context
- Gemini native tool calling for retrieval, document search, verification, gap probing, planning, and source quality checks
- Markdown answers with citations where evidence is available
- Structured API response with answer, sources, citations, evidence summary, confidence, and quality metadata
- Source evidence side panel in the UI
- Retrieval feedback endpoint and UI thumbs up/down controls
- Semantic cache for near-duplicate queries
- Query logging and feedback logging
- Index refresh status and rebuild endpoint

## Environment Variables

Create `backend/.env`:

```dotenv
GOOGLE_API_KEY=your_google_gemini_api_key
GEMINI_MODEL_NAME=gemini-2.5-flash

INDEX_FILE_1=pdf_index_enhanced1.pkl
INDEX_FILE_2=pdf_index_enhanced2.pkl
INDEX_FILE_3=pdf_index_enhanced3.pkl
INDEX_FILE_4=pdf_index_enhanced4.pkl
PDF_FOLDER=./pdfs

RAG_RELEVANCE_THRESHOLD=0.60
RAG_SEMANTIC_CACHE_THRESHOLD=0.965
RAG_FAST_OUTPUT_TOKENS=4096
RAG_DETAILED_OUTPUT_TOKENS=12000
RAG_LOG_DIR=./logs
```

Create `frontend/.env` if needed:

```dotenv
VITE_API_URL=http://localhost:5000
VITE_FIREBASE_API_KEY=your_new_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_new_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_new_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_new_project_id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_new_messaging_sender_id
VITE_FIREBASE_APP_ID=your_new_firebase_app_id
```

## Install

Backend:

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

Frontend:

```bash
cd frontend
npm install
```

## Run

Backend:

```bash
cd backend
venv\Scripts\activate
python app.py
```

Frontend:

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173`.

## Prompting Guide

Use clear prompt starters to control answer structure:

- `what are` for descriptive lists and explanations
- `how many` for counts and categories
- `describe` or `informative` for detailed answers
- `list` for bullet-point answers
- `compare` for table-style comparisons
- `steps` for workflows and procedures

Examples:

```text
What are the rules for sanctuary, national park, and strict nature reserve categories?
```

```text
How many protected area categories are mentioned in the documents?
```

```text
Describe the main threats to Sri Lankan wetlands and list the policy responses.
```

```text
Compare national parks and sanctuaries in a table with citations.
```

See [docs/chatbot_prompt_guide.md](docs/chatbot_prompt_guide.md) for more templates.

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Backend and pipeline status |
| GET | `/api/models` | Available Gemini model metadata |
| POST | `/api/chat` | Non-streaming chat response |
| POST | `/api/chat/stream` | SSE chat response |
| GET | `/api/sources` | Indexed source documents |
| GET | `/api/stats` | Index statistics |
| GET | `/api/sessions` | List chat sessions |
| GET | `/api/session/<session_id>` | Load a session |
| DELETE | `/api/session/<session_id>` | Delete a session |
| POST | `/api/clear-history` | Clear active pipeline memory |
| POST | `/api/feedback` | Store thumbs up/down feedback |
| GET | `/api/index-refresh/status` | Check PDF/index staleness |
| POST | `/api/index-refresh/run` | Rebuild stale index |

## Troubleshooting

- **RAG pipeline not ready:** Confirm the `.pkl` index files exist in `backend/`, or place PDFs in `PDF_FOLDER` and rebuild the index.
- **Gemini error:** Confirm `GOOGLE_API_KEY` is present in `backend/.env`.
- **Firebase Google sign-in error:** Enable Google as a sign-in provider in Firebase Console and add `localhost`, `127.0.0.1`, and your deployed domain under Authentication > Settings > Authorized domains.
- **Frontend cannot reach backend:** Set `VITE_API_URL=http://localhost:5000`.
- **Old UI still visible:** Restart Vite or hard refresh the browser after rebuilding.
"# adshan" 
"# adshan" 
