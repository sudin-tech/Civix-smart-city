"""Deterministic, explainable priority engine.

Citizens provide structured facts via the dynamic report form. CivicOS turns
those facts into a priority score using fixed weights. The score is normalized
into a level and every contributing factor is recorded so the result can always
explain itself.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from app.services.categories import CATEGORY_MAP, PHOTO_EVIDENCE_POINTS

LEVEL_THRESHOLDS: list[tuple[int, str]] = [
    (80, "CRITICAL"),
    (60, "HIGH"),
    (30, "MEDIUM"),
    (0, "LOW"),
]


@dataclass
class PriorityReason:
    label: str
    points: int

    def as_dict(self) -> dict:
        return {"label": self.label, "points": self.points}


@dataclass
class PriorityResult:
    score: int
    level: str
    reasons: list[PriorityReason] = field(default_factory=list)

    def as_dict(self) -> dict:
        return {
            "score": min(self.score, 100),
            "level": self.level,
            "reasons": [r.as_dict() for r in self.reasons],
            "total": self.score,
        }


def priority_level(score: int) -> str:
    for threshold, level in LEVEL_THRESHOLDS:
        if score >= threshold:
            return level
    return "LOW"


def calculate_priority(
    category: str,
    details: dict | None = None,
    has_photo: bool = False,
) -> PriorityResult:
    """Compute a deterministic priority from structured facts."""
    details = details or {}
    score = 0
    reasons: list[PriorityReason] = []

    cat = CATEGORY_MAP.get(category)
    if cat:
        for q in cat.questions:
            answer = details.get(q.key)
            if answer is None or answer == "" or (isinstance(answer, str) and answer.lower() == "no"):
                continue
            points = int(q.puts.get(answer, 0))
            if points:
                score += points
                text = q.short_label()
                if q.type in ("select", "radio") and q.key not in ("duration",):
                    text = f"{answer}: {text}"
                reasons.append(PriorityReason(label=text, points=points))

    if has_photo:
        score += PHOTO_EVIDENCE_POINTS
        reasons.append(PriorityReason(label="Photo evidence", points=PHOTO_EVIDENCE_POINTS))

    return PriorityResult(score=score, level=priority_level(score), reasons=reasons)