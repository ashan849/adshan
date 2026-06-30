from __future__ import annotations

import re
from dataclasses import asdict
from typing import Any, Dict, Iterable, List, Tuple

from .schemas import EvidenceCoverage, QualityReport


class EvidenceAnalyzer:
    def assess(self, question: str, scored_docs: List[Tuple[Any, float]], min_docs: int = 3) -> EvidenceCoverage:
        if not scored_docs:
            return EvidenceCoverage("weak", 0.0, "No retrieved evidence met the relevance filter.", ["No relevant chunks found."])
        avg = sum(float(score) for _doc, score in scored_docs) / len(scored_docs)
        unique_sources = {getattr(doc, "metadata", {}).get("source", "Unknown") for doc, _score in scored_docs}
        gaps = []
        if len(scored_docs) < min_docs:
            gaps.append(f"Only {len(scored_docs)} relevant chunks selected.")
        if len(unique_sources) < 2 and len(scored_docs) >= min_docs:
            gaps.append("Evidence comes from a single source document.")
        if avg >= 0.72 and len(scored_docs) >= min_docs:
            status = "strong"
        elif avg >= 0.60:
            status = "moderate"
        else:
            status = "weak"
        reason = f"{len(scored_docs)} chunk(s), {len(unique_sources)} source(s), average relevance {avg:.2f}."
        return EvidenceCoverage(status, round(min(avg, 1.0), 4), reason, gaps)


class CitationValidator:
    CITATION_RE = re.compile(r"\[([^\[\],]+?),\s*(?:Page|page|p\.?)\s*([^\]]+?)\]")

    def extract(self, answer: str) -> List[Dict[str, str]]:
        citations = []
        for source, page in self.CITATION_RE.findall(answer or ""):
            citations.append({"source": source.strip(), "page": str(page).strip()})
        return citations

    def validate(self, answer: str, docs: Iterable[Any]) -> Dict[str, Any]:
        citations = self.extract(answer)
        anchors = {
            (str(getattr(doc, "metadata", {}).get("source", "")).lower(), str(getattr(doc, "metadata", {}).get("page", "")))
            for doc in docs
        }
        valid = []
        for citation in citations:
            source_l = citation["source"].lower()
            page = citation["page"]
            if any((source_l in src or src in source_l) and page == p for src, p in anchors):
                valid.append(citation)
        return {
            "citations": citations,
            "valid": valid,
            "citation_count": len(citations),
            "valid_citation_count": len(valid),
        }


class AnswerQualityGate:
    def __init__(self):
        self.citation_validator = CitationValidator()

    def check(self, answer: str, docs: List[Any], evidence: EvidenceCoverage, mode: str) -> QualityReport:
        words = len((answer or "").split())
        citation_report = self.citation_validator.validate(answer, docs)
        warnings = []
        if words < 25:
            warnings.append("Answer is very short.")
        if citation_report["citation_count"] == 0 and docs:
            warnings.append("No citation anchors found in answer.")
        if evidence.status == "weak":
            warnings.append("Evidence coverage is weak.")
        hallucination_risk = "low"
        if evidence.status == "weak" or citation_report["citation_count"] == 0:
            hallucination_risk = "high"
        elif evidence.status == "moderate" or citation_report["valid_citation_count"] < citation_report["citation_count"]:
            hallucination_risk = "medium"
        return QualityReport(
            passed=hallucination_risk != "high",
            length_words=words,
            citation_count=citation_report["citation_count"],
            valid_citation_count=citation_report["valid_citation_count"],
            hallucination_risk=hallucination_risk,
            warnings=warnings,
        )

    @staticmethod
    def to_dict(report: QualityReport) -> Dict[str, Any]:
        return asdict(report)

