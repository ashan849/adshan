from __future__ import annotations

import os
import pickle
import threading
import time
from typing import Callable, Dict, List


class IndexRefreshScheduler:
    def __init__(self, pdf_folder: str, manifest_file: str, interval_seconds: int = 900):
        self.pdf_folder = pdf_folder
        self.manifest_file = manifest_file
        self.interval_seconds = interval_seconds
        self.last_status = {"running": False, "stale": False, "changed_files": []}
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def _scan(self) -> Dict[str, float]:
        if not os.path.isdir(self.pdf_folder):
            return {}
        return {
            name: os.path.getmtime(os.path.join(self.pdf_folder, name))
            for name in sorted(os.listdir(self.pdf_folder))
            if name.lower().endswith(".pdf")
        }

    def _load_manifest(self) -> Dict[str, float]:
        if not os.path.exists(self.manifest_file):
            return {}
        try:
            with open(self.manifest_file, "rb") as f:
                return pickle.load(f)
        except Exception:
            return {}

    def _save_manifest(self, manifest: Dict[str, float]) -> None:
        os.makedirs(os.path.dirname(self.manifest_file), exist_ok=True)
        tmp_file = f"{self.manifest_file}.tmp"
        with open(tmp_file, "wb") as f:
            pickle.dump(manifest, f, protocol=pickle.HIGHEST_PROTOCOL)
        os.replace(tmp_file, self.manifest_file)

    def detect_changes(self) -> List[str]:
        current = self._scan()
        previous = self._load_manifest()
        changed = [name for name, mtime in current.items() if previous.get(name) != mtime]
        removed = [name for name in previous if name not in current]
        self.last_status = {"running": self._thread is not None and self._thread.is_alive(), "stale": bool(changed or removed), "changed_files": changed + removed}
        return changed + removed

    def mark_fresh(self) -> None:
        self._save_manifest(self._scan())
        self.last_status = {"running": self._thread is not None and self._thread.is_alive(), "stale": False, "changed_files": []}

    def start(self, refresh_callback: Callable[[], None] | None = None) -> None:
        if self._thread and self._thread.is_alive():
            return

        def loop():
            while not self._stop.wait(self.interval_seconds):
                changed = self.detect_changes()
                if changed and refresh_callback:
                    refresh_callback()
                    self.mark_fresh()

        self._thread = threading.Thread(target=loop, daemon=True)
        self._thread.start()

