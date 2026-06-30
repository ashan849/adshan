from __future__ import annotations

import json
import os
import threading
from datetime import datetime
from typing import Any, Dict


class JSONLStore:
    def __init__(self, path: str):
        self.path = path
        self._lock = threading.Lock()
        os.makedirs(os.path.dirname(path), exist_ok=True)

    def append(self, record: Dict[str, Any]) -> None:
        payload = {"timestamp": datetime.utcnow().isoformat(), **record}
        with self._lock:
            with open(self.path, "a", encoding="utf-8") as f:
                f.write(json.dumps(payload, ensure_ascii=False, default=str) + "\n")


class QueryLogger:
    def __init__(self, log_dir: str):
        self.store = JSONLStore(os.path.join(log_dir, "queries.jsonl"))

    def log(self, record: Dict[str, Any]) -> None:
        self.store.append(record)


class FeedbackStore:
    def __init__(self, log_dir: str):
        self.store = JSONLStore(os.path.join(log_dir, "feedback.jsonl"))

    def add(self, session_id: str, message_id: str, rating: str, comment: str = "", metadata: Dict[str, Any] | None = None) -> None:
        self.store.append({
            "session_id": session_id,
            "message_id": message_id,
            "rating": rating,
            "comment": comment,
            "metadata": metadata or {},
        })

