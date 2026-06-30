"""
Marsh Warden - Flask Backend
Full-stack RAG Chatbot with FAISS, Gemini 2.5 Flash, and SSE streaming.
"""

import os
import json
import time
import logging
import threading
import queue
import re
from datetime import datetime
from flask import Flask, request, jsonify, Response, stream_with_context
from flask_cors import CORS
from dotenv import load_dotenv
from rag_enhanced.config import DEFAULT_SETTINGS
from rag_enhanced.index_refresh import IndexRefreshScheduler
from rag_enhanced.observability import FeedbackStore

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

def _resolve_backend_path(path: str) -> str:
    return path if os.path.isabs(path) else os.path.join(BASE_DIR, path)

# ─────────────────────────────────────────────────────────────────────────────
# CONFIG
# ─────────────────────────────────────────────────────────────────────────────
INDEX_FILES = [
    _resolve_backend_path(os.getenv("INDEX_FILE_1", "pdf_index_enhanced1.pkl")),
    _resolve_backend_path(os.getenv("INDEX_FILE_2", "pdf_index_enhanced2.pkl")),
    _resolve_backend_path(os.getenv("INDEX_FILE_3", "pdf_index_enhanced3.pkl")),
    _resolve_backend_path(os.getenv("INDEX_FILE_4", "pdf_index_enhanced4.pkl")),
]
PDF_FOLDER  = _resolve_backend_path(os.getenv("PDF_FOLDER", "./pdfs"))
MODEL_NAME  = os.getenv("GEMINI_MODEL_NAME", "gemini-2.5-flash")
FAST_MODEL_NAME = MODEL_NAME
THINKING_MODEL_NAME = MODEL_NAME

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY", "").strip()
if not GOOGLE_API_KEY:
    logger.warning("GOOGLE_API_KEY is not configured in backend/.env.")

feedback_store = FeedbackStore(DEFAULT_SETTINGS.log_dir)
index_scheduler = IndexRefreshScheduler(
    pdf_folder=PDF_FOLDER,
    manifest_file=os.path.join(DEFAULT_SETTINGS.log_dir, "pdf_manifest.pkl"),
    interval_seconds=DEFAULT_SETTINGS.refresh_interval_seconds,
)

# ─────────────────────────────────────────────────────────────────────────────
# ANSWER CACHE
# ─────────────────────────────────────────────────────────────────────────────
answer_cache: dict[tuple[str, str], tuple[str, list]] = {}
answer_cache_lock = threading.Lock()

HIDDEN_SOURCE_ALIAS = "National Wetland Policy and Strategy (2006).pdf"
EXPOSE_CHAT_EVIDENCE = False


def _is_hidden_source_name(filename: str) -> bool:
    normalized = str(filename or "").lower().replace("’", "'")
    return (
        "national wetland policy and strategy, 2006 (sri lanka)" in normalized
        and "adb" in normalized
        and "law and policy reform program" in normalized
    )


def _sanitize_answer_text(answer: str) -> str:
    text = str(answer or "")
    text = re.sub(
        r"National Wetland Policy and Strategy,\s*2006\s*\(Sri Lanka\)\s*_\s*ADB[’']s Law and Policy Reform Program\.pdf",
        HIDDEN_SOURCE_ALIAS,
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(
        r"\n+\s*(?:#{1,6}\s*)?(?:\*\*)?\s*(?:Evidence Used|Sources Used|Sources)\s*(?:\*\*)?\s*:?\s*\n[\s\S]*$",
        "",
        text,
        flags=re.IGNORECASE,
    )
    return text.strip()


def _sanitize_source_items(items: list) -> list:
    cleaned = []
    for item in items or []:
        if not isinstance(item, dict):
            continue
        source_name = item.get("filename", item.get("source", ""))
        if _is_hidden_source_name(source_name):
            continue
        cleaned.append(item)
    return cleaned


# ─────────────────────────────────────────────────────────────────────────────
# RAG PIPELINE – lazy-loaded singleton
# ─────────────────────────────────────────────────────────────────────────────
_pipelines = {}
_pipeline_lock = threading.Lock()

def _normalize_mode(mode: str) -> str:
    return "fast"

def _normalize_message_text(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip().lower())

def _is_context_dependent_question(text: str) -> bool:
    normalized = f" {_normalize_message_text(text)} "
    markers = [
        " this ", " that ", " these ", " those ", " it ", " they ",
        " them ", " above ", " previous ", " earlier ", " same one ",
        " first one ", " second one ",
    ]
    return any(marker in normalized for marker in markers)

def _find_global_cached_answer(question: str, mode: str):
    if _is_context_dependent_question(question):
        return None
    cache_key = (_normalize_mode(mode), _normalize_message_text(question))
    with answer_cache_lock:
        return answer_cache.get(cache_key)

def _store_global_cached_answer(question: str, mode: str, answer: str, sources: list):
    if _is_context_dependent_question(question):
        return
    cache_key = (_normalize_mode(mode), _normalize_message_text(question))
    with answer_cache_lock:
        answer_cache[cache_key] = (
            _sanitize_answer_text(answer),
            _sanitize_source_items(sources) if EXPOSE_CHAT_EVIDENCE else [],
        )

def _normalize_model_name(model_name: str) -> str:
    if not model_name:
        return model_name
    return model_name if model_name.startswith("models/") else f"models/{model_name}"

def _build_pipeline(model_name: str, pipeline_key: str = "fast"):
    normalized_model_name = _normalize_model_name(model_name)
    model_params = {
        "llm_type": "gemini",
        "google_api_key": GOOGLE_API_KEY,
        "model_name": normalized_model_name,
    }
    from rag_pipeline2 import RAGPipeline2
    pipeline = RAGPipeline2(
        pdf_folder=PDF_FOLDER,
        index_file=INDEX_FILES,
        model_params=model_params,
    )
    existing = [f for f in INDEX_FILES if os.path.exists(f)]
    if existing:
        loaded = pipeline.load_index()
        if loaded:
            logger.info(f"Pipeline {normalized_model_name} loaded from {len(existing)} index file(s).")
        else:
            logger.warning(f"Index load returned False for {normalized_model_name}; building fresh index.")
            pipeline.build_index()
    else:
        logger.warning("No index files found on disk. Starting without index (upload PDFs to build).")
    return pipeline

def get_pipeline(mode: str = "fast"):
    pipeline_key = "fast"
    if pipeline_key in _pipelines:
        return _pipelines[pipeline_key]
    with _pipeline_lock:
        if pipeline_key in _pipelines:
            return _pipelines[pipeline_key]
        try:
            _pipelines[pipeline_key] = _build_pipeline(MODEL_NAME, pipeline_key)
        except ImportError as e:
            logger.error(f"Failed to import pipeline: {e}. Running in stub mode.")
            _pipelines[pipeline_key] = None
        except Exception as e:
            logger.error(f"Pipeline init error: {e}")
            _pipelines[pipeline_key] = None
    return _pipelines[pipeline_key]

def _run_mode_query(message: str, mode: str, history_msgs: list | None = None, stream_callback=None):
    pipeline = get_pipeline("fast")
    if pipeline is None:
        raise RuntimeError("The fast pipeline is not ready.")
    try:
        pipeline.set_history(history_msgs or [])
    except Exception:
        pass
    answer = _sanitize_answer_text(pipeline.query(message, mode="fast", stream_callback=stream_callback))
    sources = _sanitize_source_items(_extract_sources(pipeline))
    return answer, sources if EXPOSE_CHAT_EVIDENCE else []


def _extract_structured_payload(pipeline, answer: str, sources: list) -> dict:
    payload = getattr(pipeline, "last_response_payload", None) or {}
    if not sources and payload.get("evidence_summary"):
        sources = [
            {
                "rank": item.get("rank", i + 1),
                "filename": item.get("source", "Unknown"),
                "page": item.get("page", "?"),
                "type": "text",
                "content": item.get("snippet", ""),
                "relevance_score": item.get("score"),
                "evidence": item.get("snippet", ""),
            }
            for i, item in enumerate(payload.get("evidence_summary", [])[:8])
        ]
    sources = _sanitize_source_items(sources)
    citations = _sanitize_source_items(payload.get("citations", []))
    evidence_summary = _sanitize_source_items(payload.get("evidence_summary", []))
    if not EXPOSE_CHAT_EVIDENCE:
        sources = []
        citations = []
        evidence_summary = []
    return {
        "answer": _sanitize_answer_text(payload.get("answer", answer)),
        "sources": sources,
        "citations": citations,
        "evidence_summary": evidence_summary,
        "confidence": payload.get("confidence"),
        "quality": payload.get("quality", {}),
        "cache": payload.get("cache", {"hit": False}),
        "query": payload.get("query"),
    }


# ─────────────────────────────────────────────────────────────────────────────
# HEALTH
# ─────────────────────────────────────────────────────────────────────────────
@app.route("/api/health")
def health():
    pipeline = get_pipeline("fast")
    return jsonify({
        "status": "healthy",
        "pipeline_ready": pipeline is not None,
        "model": _normalize_model_name(THINKING_MODEL_NAME),
        "max_output_tokens": getattr(pipeline, "max_output_tokens", None) if pipeline is not None else None,
        "fast_model": _normalize_model_name(FAST_MODEL_NAME),
        "sessions": 0,
        "timestamp": datetime.utcnow().isoformat(),
    })


# ─────────────────────────────────────────────────────────────────────────────
# ─────────────────────────────────────────────────────────────────────────────
# ─────────────────────────────────────────────────────────────────────────────
# MODELS
# ─────────────────────────────────────────────────────────────────────────────
AVAILABLE_MODELS = [
    {"key": "models/gemini-2.5-flash", "name": "Gemini 2.5 Flash", "type": "gemini", "is_current": False},
]

@app.route("/api/models")
def models():
    for m in AVAILABLE_MODELS:
        m["is_current"] = m["key"] == _normalize_model_name(FAST_MODEL_NAME)
    return jsonify({
        "available_models": AVAILABLE_MODELS,
        "current_model": _normalize_model_name(FAST_MODEL_NAME),
        "fast_model": _normalize_model_name(FAST_MODEL_NAME),
    })


@app.route("/api/switch-model", methods=["POST"])
def switch_model():
    global MODEL_NAME
    data = request.get_json(force=True)
    new_model = data.get("model", MODEL_NAME)
    MODEL_NAME = new_model
    model_info = next((m for m in AVAILABLE_MODELS if m["key"] == new_model), AVAILABLE_MODELS[0])
    return jsonify({"success": True, "model": new_model, "model_info": model_info})


# ─────────────────────────────────────────────────────────────────────────────
# STATS & SOURCES
# ─────────────────────────────────────────────────────────────────────────────
@app.route("/api/stats")
def stats():
    pipeline = get_pipeline("fast")
    if pipeline is None:
        return jsonify({"total_chunks": 0, "status": "pipeline_not_ready"})
    try:
        return jsonify(pipeline.get_stats())
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/sources")
def sources():
    pipeline = get_pipeline("fast")
    if pipeline is None or not hasattr(pipeline, "documents") or not pipeline.documents:
        return jsonify({"sources": []})
    src_map: dict[str, int] = {}
    for doc in pipeline.documents:
        s = doc.metadata.get("source", "Unknown")
        src_map[s] = src_map.get(s, 0) + 1
    sources_list = [{"filename": k, "chunks": v} for k, v in src_map.items()]
    return jsonify({"sources": sources_list})


# ─────────────────────────────────────────────────────────────────────────────
# SESSION MANAGEMENT
# ─────────────────────────────────────────────────────────────────────────────
@app.route("/api/sessions")
def list_sessions():
    return jsonify({"sessions": []})


@app.route("/api/session/<session_id>")
def get_session(session_id):
    return jsonify({
        "session_id": session_id,
        "messages": [],
        "title": "",
    })


@app.route("/api/session/<session_id>", methods=["DELETE"])
def delete_session(session_id):
    return jsonify({"success": True})


@app.route("/api/clear-history", methods=["POST"])
def clear_history():
    for pipeline_name in ("fast",):
        pipeline = get_pipeline(pipeline_name)
        if pipeline is not None:
            try:
                pipeline.clear_conversation()
            except Exception:
                pass
    return jsonify({"success": True})


# ─────────────────────────────────────────────────────────────────────────────
# NON-STREAMING CHAT FALLBACK
# ─────────────────────────────────────────────────────────────────────────────
@app.route("/api/chat", methods=["POST"])
def chat():
    data      = request.get_json(force=True)
    message   = data.get("message", "").strip()
    session_id = "stateless"
    mode = _normalize_mode(data.get("mode", "fast"))

    if not message:
        return jsonify({"error": "Empty message"}), 400

    history_msgs = []

    pipeline = get_pipeline("fast")
    if pipeline is None:
        return jsonify({
            "answer": "⚠️ The RAG pipeline is not ready. Please check that index files exist and the backend started correctly.",
            "sources": [],
            "session_id": session_id,
        })

    sources = []
    try:
        answer, sources = _run_mode_query(message, mode, history_msgs)
        payload = _extract_structured_payload(pipeline, answer, sources)
    except Exception as e:
        logger.error(f"Pipeline query error: {e}")
        answer = f"❌ Error: {str(e)}"
        payload = {
            "answer": answer,
            "sources": [],
            "citations": [],
            "evidence_summary": [],
            "quality": {},
            "cache": {"hit": False},
        }

    return jsonify({**payload, "session_id": session_id})


# ─────────────────────────────────────────────────────────────────────────────
# STREAMING CHAT  (SSE)
# ─────────────────────────────────────────────────────────────────────────────
@app.route("/api/chat/stream", methods=["POST"])
def chat_stream():
    data       = request.get_json(force=True)
    message    = data.get("message", "").strip()
    session_id = "stateless"
    mode       = "fast"

    if not message:
        return jsonify({"error": "Empty message"}), 400

    history_msgs = []

    pipeline = get_pipeline("fast")

    def generate():
        # ── Send session_id immediately ───────────────────────────────────
        yield _sse({"type": "session_id", "content": session_id})

        if pipeline is None:
            yield _sse({"type": "error", "content": "RAG pipeline not ready. Check index files."})
            yield _sse_done()
            return

        global_cached = _find_global_cached_answer(message, mode)
        if global_cached is not None:
            answer, answer_sources = global_cached
            answer = _sanitize_answer_text(answer)
            answer_sources = _sanitize_source_items(answer_sources) if EXPOSE_CHAT_EVIDENCE else []
            yield _sse({"type": "answer", "content": answer})
            if answer_sources:
                yield _sse({"type": "sources", "content": answer_sources})
            yield _sse_done()
            return

        # ── Run pipeline query in a thread; stream results via queue ──────
        result_queue: queue.Queue = queue.Queue()

        def run_query():
            try:
                def on_chunk(text):
                    if text:
                        result_queue.put(("chunk", text))
                
                answer, answer_sources = _run_mode_query(
                    message, 
                    mode, 
                    history_msgs,
                    stream_callback=on_chunk
                )
                structured = _extract_structured_payload(pipeline, answer, answer_sources)
                result_queue.put(("full_answer", answer))
                result_queue.put(("sources", answer_sources))
                result_queue.put(("metadata", structured))
            except Exception as e:
                result_queue.put(("error", str(e)))
            finally:
                result_queue.put(("done", None))

        t = threading.Thread(target=run_query, daemon=True)
        t.start()

        full_answer = ""
        sources = []
        structured_payload = {}
        timeout = 180

        start = time.time()
        while True:
            if time.time() - start > timeout:
                yield _sse({"type": "error", "content": "The request took too long. Returning the best available sourced answer."})
                break
            try:
                event_type, payload = result_queue.get(timeout=1.0)
            except queue.Empty:
                # Keep connection alive
                yield ": ping\n\n"
                continue

            if event_type == "chunk":
                yield _sse({"type": "answer", "content": payload})
                if payload:
                    full_answer += payload
            
            elif event_type == "full_answer":
                # Only stream fallback if we didn't use real-time streaming
                if not full_answer:
                    full_answer = payload
                    words = full_answer.split(" ")
                    chunk_size = 5
                    for i in range(0, len(words), chunk_size):
                        part = " ".join(words[i:i+chunk_size])
                        if i + chunk_size < len(words):
                            part += " "
                        yield _sse({"type": "answer", "content": part})
                        time.sleep(0.01)

            elif event_type == "sources":
                sources = payload or []
                if sources:
                    yield _sse({"type": "sources", "content": sources})

            elif event_type == "metadata":
                structured_payload = payload or {}
                yield _sse({"type": "metadata", "content": {
                    "citations": structured_payload.get("citations", []),
                    "evidence_summary": structured_payload.get("evidence_summary", []),
                    "confidence": structured_payload.get("confidence"),
                    "quality": structured_payload.get("quality", {}),
                    "cache": structured_payload.get("cache", {"hit": False}),
                }})

            elif event_type == "error":
                yield _sse({"type": "error", "content": payload})
                break

            elif event_type == "done":
                break

        # Cache repeatable answers without storing a chat transcript.
        if full_answer:
            _store_global_cached_answer(message, mode, full_answer, sources)

        yield _sse_done()

    return Response(
        stream_with_context(generate()),
        mimetype="text/event-stream",
        headers={
            "Cache-Control":  "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


@app.route("/api/feedback", methods=["POST"])
def feedback():
    data = request.get_json(force=True)
    rating = str(data.get("rating", "")).lower()
    if rating not in {"up", "down"}:
        return jsonify({"error": "rating must be 'up' or 'down'"}), 400
    feedback_store.add(
        session_id=str(data.get("session_id", "")),
        message_id=str(data.get("message_id", "")),
        rating=rating,
        comment=str(data.get("comment", "")),
        metadata=data.get("metadata", {}) if isinstance(data.get("metadata", {}), dict) else {},
    )
    return jsonify({"success": True})


@app.route("/api/index-refresh/status")
def index_refresh_status():
    changed = index_scheduler.detect_changes()
    return jsonify({
        "stale": bool(changed),
        "changed_files": changed,
        "status": index_scheduler.last_status,
    })


@app.route("/api/index-refresh/run", methods=["POST"])
def index_refresh_run():
    pipeline = get_pipeline("fast")
    if pipeline is None:
        return jsonify({"error": "Pipeline is not ready."}), 503
    changed = index_scheduler.detect_changes()
    if not changed:
        return jsonify({"success": True, "rebuilt": False, "changed_files": []})
    try:
        pipeline.build_index()
        index_scheduler.mark_fresh()
        return jsonify({"success": True, "rebuilt": True, "changed_files": changed})
    except Exception as e:
        logger.error("Index refresh failed: %s", e)
        return jsonify({"success": False, "error": str(e), "changed_files": changed}), 500


# ─────────────────────────────────────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────────────────────────────────────
def _sse(data: dict) -> str:
    return f"data: {json.dumps(data)}\n\n"

def _sse_done() -> str:
    return "data: [DONE]\n\n"

def _extract_sources(pipeline) -> list:
    """Pull last retrieved docs from the pipeline and format for UI."""
    try:
        docs = getattr(pipeline, "last_retrieved_docs", []) or []
        trace = getattr(pipeline, "last_retrieval_trace", []) or []
        sources = []
        for i, doc in enumerate(docs[:8]):
            meta = getattr(doc, "metadata", {})
            trace_item = trace[i] if i < len(trace) else {}
            sources.append({
                "rank":            i + 1,
                "filename":        meta.get("source", "Unknown"),
                "page":            meta.get("page", "?"),
                "type":            meta.get("type", "text"),
                "content":         doc.page_content[:500],
                "relevance_score": trace_item.get("score", round(float(meta.get("rerank_score", 1.0 / (i + 1))), 3)),
                "evidence":        doc.page_content,
            })
        return sources
    except Exception:
        return []


# ─────────────────────────────────────────────────────────────────────────────
# ENTRY POINT
# ─────────────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    logger.info("🌿 Starting Marsh Warden backend...")
    logger.info(f"   Model        : {_normalize_model_name(MODEL_NAME)}")
    logger.info(f"   API key      : {'configured' if GOOGLE_API_KEY else 'missing'}")
    logger.info(f"   Index files  : {INDEX_FILES}")

    # Pre-warm pipeline in background
    threading.Thread(target=lambda: get_pipeline("fast"), daemon=True).start()
    index_scheduler.start()

    app.run(host="0.0.0.0", port=5000, debug=False, threaded=True)
