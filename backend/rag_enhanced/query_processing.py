import re
from typing import Dict, List

from .schemas import RefinedQuery


class QueryProcessor:
    STOP_PREFIXES = [
        r"^(?:please|kindly)\s+",
        r"^(?:can you|could you|would you|will you)\s+",
        r"^(?:tell me|explain|describe|show me|give me|provide)\s+(?:about\s+|me\s+)?",
        r"^(?:what is|what are|what was|what were)\s+",
        r"^(?:how does|how do|how can|how to)\s+",
        r"^(?:i want to know|i need to know|i would like to know)\s+",
    ]

    TYPE_MARKERS: Dict[str, List[str]] = {
        "legal_policy": ["policy", "act", "law", "regulation", "section", "permit", "authority"],
        "penalty": ["penalty", "penalties", "fine", "offence", "offense", "violation", "sanction"],
        "procedure": ["step", "process", "procedure", "method", "implement", "restore", "monitor"],
        "comparison": ["compare", "comparison", "difference", "advantages", "disadvantages"],
        "temporal": ["date", "year", "timeline", "period", "deadline"],
        "definition": ["define", "definition", "meaning", "what is", "overview"],
    }

    TABLE_MARKERS = {
        "table", "compare", "comparison", "difference", "penalty", "fine", "fees",
        "criteria", "steps", "requirements", "duties", "powers", "sections",
        "dates", "timeline", "advantages", "disadvantages", "list", "summary",
    }

    CONTEXT_MARKERS = {
        "this", "that", "these", "those", "it", "they", "them", "above",
        "previous", "earlier", "same one", "first one", "second one",
    }

    def normalize(self, question: str) -> str:
        q = re.sub(r"\s+", " ", (question or "").strip())
        q_lower = q.lower()
        for pattern in self.STOP_PREFIXES:
            q_lower = re.sub(pattern, "", q_lower, flags=re.IGNORECASE).strip()
        return q_lower or q.lower()

    def detect_query_type(self, question: str) -> str:
        q = question.lower()
        hits = []
        for query_type, markers in self.TYPE_MARKERS.items():
            if any(marker in q for marker in markers):
                hits.append(query_type)
        return hits[0] if hits else "general"

    def detect_intent(self, question: str, requested_mode: str = "") -> str:
        q = question.lower()
        if requested_mode == "thinking":
            return "deep"
        if any(marker in q for marker in ["comprehensive", "in detail", "detailed", "elaborate", "analyze"]):
            return "detailed"
        return "direct"

    def expand(self, question: str) -> List[str]:
        base = (question or "").strip()
        normalized = self.normalize(base)
        q_lower = normalized.lower()
        expansions = [normalized, base]

        if self.detect_query_type(base) == "definition":
            expansions.append(f"definition meaning overview {normalized}")
        if any(marker in q_lower for marker in self.TYPE_MARKERS["legal_policy"]):
            expansions.append(f"{normalized} policy act regulation legal requirement")
        if any(marker in q_lower for marker in self.TYPE_MARKERS["penalty"]):
            expansions.append(f"{normalized} penalties fines offences violations")
        if any(marker in q_lower for marker in self.TYPE_MARKERS["procedure"]):
            expansions.append(f"{normalized} process procedure steps method")
        if any(marker in q_lower for marker in self.TYPE_MARKERS["temporal"]):
            expansions.append(f"{normalized} date year timeline period")

        seen, unique = set(), []
        for item in expansions:
            key = item.strip().lower()
            if key and key not in seen:
                seen.add(key)
                unique.append(item.strip())
        return unique[:5]

    def refine(self, question: str, requested_mode: str = "") -> RefinedQuery:
        normalized = self.normalize(question)
        q_words = set(re.findall(r"[a-zA-Z][a-zA-Z_-]*", question.lower()))
        return RefinedQuery(
            original=question,
            normalized=normalized,
            intent=self.detect_intent(question, requested_mode),
            query_type=self.detect_query_type(question),
            variants=self.expand(question),
            needs_table=bool(q_words & self.TABLE_MARKERS),
            is_context_dependent=bool(q_words & self.CONTEXT_MARKERS),
        )

