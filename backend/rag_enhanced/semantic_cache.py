from __future__ import annotations

import time
from collections import OrderedDict
from typing import Any, Dict, Optional

import numpy as np


class SemanticCache:
    def __init__(self, embedding_model, threshold: float = 0.965, max_entries: int = 256):
        self.embedding_model = embedding_model
        self.threshold = threshold
        self.max_entries = max_entries
        self._entries: OrderedDict[str, Dict[str, Any]] = OrderedDict()

    def _embed(self, text: str) -> np.ndarray:
        emb = self.embedding_model.encode([text], normalize_embeddings=True, convert_to_numpy=True, show_progress_bar=False)
        return np.asarray(emb[0], dtype=np.float32)

    def get(self, query: str, mode: str) -> Optional[Dict[str, Any]]:
        if not query or not self._entries:
            return None
        query_emb = self._embed(query)
        best_key, best_score, best_entry = None, -1.0, None
        for key, entry in self._entries.items():
            if entry.get("mode") != mode:
                continue
            score = float(np.dot(query_emb, entry["embedding"]))
            if score > best_score:
                best_key, best_score, best_entry = key, score, entry
        if best_entry and best_score >= self.threshold:
            self._entries.move_to_end(best_key)
            return {
                "hit": True,
                "similarity": round(best_score, 6),
                "query": best_entry["query"],
                "response": best_entry["response"],
            }
        return None

    def set(self, query: str, mode: str, response: Dict[str, Any]) -> None:
        if not query or not response:
            return
        key = f"{mode}:{query.strip().lower()}"
        self._entries[key] = {
            "query": query,
            "mode": mode,
            "embedding": self._embed(query),
            "response": response,
            "created_at": time.time(),
        }
        self._entries.move_to_end(key)
        while len(self._entries) > self.max_entries:
            self._entries.popitem(last=False)

