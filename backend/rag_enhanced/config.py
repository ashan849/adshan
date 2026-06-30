import os
from dataclasses import dataclass


@dataclass(frozen=True)
class RAGSettings:
    embedding_model_name: str = os.getenv("EMBEDDING_MODEL_NAME", "BAAI/bge-base-en-v1.5")
    cross_encoder_name: str = os.getenv("CROSS_ENCODER_NAME", "cross-encoder/ms-marco-MiniLM-L-6-v2")
    semantic_k: int = int(os.getenv("RAG_SEMANTIC_K", "30"))
    bm25_k: int = int(os.getenv("RAG_BM25_K", "30"))
    relevance_threshold: float = float(os.getenv("RAG_RELEVANCE_THRESHOLD", "0.60"))
    semantic_cache_threshold: float = float(os.getenv("RAG_SEMANTIC_CACHE_THRESHOLD", "0.965"))
    semantic_cache_max_entries: int = int(os.getenv("RAG_SEMANTIC_CACHE_MAX_ENTRIES", "256"))
    max_tool_iterations: int = int(os.getenv("RAG_MAX_TOOL_ITERATIONS", "10"))
    log_dir: str = os.getenv("RAG_LOG_DIR", os.path.join(os.path.dirname(os.path.dirname(__file__)), "logs"))
    refresh_interval_seconds: int = int(os.getenv("RAG_REFRESH_INTERVAL_SECONDS", "900"))

    fast_output_tokens: int = int(os.getenv("RAG_FAST_OUTPUT_TOKENS", "4096"))
    detailed_output_tokens: int = int(os.getenv("RAG_DETAILED_OUTPUT_TOKENS", "12000"))
    deep_output_tokens: int = int(os.getenv("RAG_DEEP_OUTPUT_TOKENS", "48000"))


DEFAULT_SETTINGS = RAGSettings()
