from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict, List, Tuple


class RRFFuser:
    def fuse(self, ranked_lists: List[List[Any]], k: int = 60) -> List[Any]:
        scores: Dict[str, Dict[str, Any]] = {}
        for ranked in ranked_lists:
            for rank, doc in enumerate(ranked, start=1):
                key = getattr(doc, "page_content", "")
                if key not in scores:
                    scores[key] = {"doc": doc, "score": 0.0}
                scores[key]["score"] = round(scores[key]["score"] + 1.0 / (k + rank), 6)
        return [item["doc"] for item in sorted(scores.values(), key=lambda x: x["score"], reverse=True)]


class ParallelHybridRetriever:
    def __init__(self, query_processor, fuser: RRFFuser | None = None):
        self.query_processor = query_processor
        self.fuser = fuser or RRFFuser()

    def retrieve(self, question: str, retriever, top_k: int, corpus_label: str, logger) -> List[Any]:
        if retriever is None:
            return []
        variants = list(dict.fromkeys(self.query_processor.expand(question)))
        logger.info("Parallel retrieval (%s): %s query variant(s)", corpus_label, len(variants))

        def run(query: str):
            try:
                docs = retriever.invoke(query)
                logger.info("Query variant '%s' returned %s docs from %s", query[:60], len(docs or []), corpus_label)
                return docs or []
            except Exception as exc:
                logger.warning("%s retrieval failed for '%s': %s", corpus_label, query, exc)
                return []

        with ThreadPoolExecutor(max_workers=max(1, len(variants))) as executor:
            ranked_lists = [docs for docs in executor.map(run, variants) if docs]
        if not ranked_lists:
            return []
        fused = self.fuser.fuse(ranked_lists)
        logger.info("RRF fusion (%s) produced %s unique docs", corpus_label, len(fused))
        return fused[: top_k * 3]

