from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional


@dataclass
class RefinedQuery:
    original: str
    normalized: str
    intent: str
    query_type: str
    variants: List[str]
    needs_table: bool = False
    is_context_dependent: bool = False


@dataclass
class RetrievalHit:
    content: str
    source: str
    page: Any
    score: float
    rank: int
    retriever: str = "hybrid"
    metadata: Dict[str, Any] = field(default_factory=dict)


@dataclass
class EvidenceCoverage:
    status: str
    confidence: float
    reason: str
    gaps: List[str] = field(default_factory=list)


@dataclass
class QualityReport:
    passed: bool
    length_words: int
    citation_count: int
    valid_citation_count: int
    hallucination_risk: str
    warnings: List[str] = field(default_factory=list)


@dataclass
class StructuredRAGResponse:
    answer: str
    citations: List[Dict[str, Any]]
    evidence_summary: List[Dict[str, Any]]
    confidence: str
    quality: Dict[str, Any]
    cache: Dict[str, Any] = field(default_factory=dict)
    query: Optional[Dict[str, Any]] = None

