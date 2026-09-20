"""Team recommendation engine.

Not auto-dispatch: CivicOS *recommends* the most appropriate municipal team and
the municipal admin approves the assignment. The recommendation is explainable.
"""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class RecommendationFactor:
    label: str
    points: int
    detail: str = ""

    def as_dict(self) -> dict:
        return {"label": self.label, "points": self.points, "detail": self.detail}


@dataclass
class RecommendationResult:
    team_id: int | None
    score: int
    factors: list[RecommendationFactor] = field(default_factory=list)
    team_name: str = ""
    team_workload: str = ""

    def as_dict(self) -> dict:
        return {
            "team_id": self.team_id,
            "score": self.score,
            "team_name": self.team_name,
            "team_workload": self.team_workload,
            "factors": [f.as_dict() for f in self.factors],
        }


def recommend_team(*, teams, category: str, ward: str | None) -> RecommendationResult:
    """Score a list of candidate teams for a report.

    Scoring (100 max):
      category match        +40
      ward match            +30
      team available        +20
      low workload          +10
    """
    best: RecommendationResult | None = None
    best_team = None

    for team in teams:
        factors: list[RecommendationFactor] = []
        score = 0

        if category in (team.supported_categories or []):
            score += 40
            factors.append(RecommendationFactor("Category match", 40, team.name))
        else:
            factors.append(RecommendationFactor("Category match", 0, "No"))

        if ward and ward in (team.wards or []):
            score += 30
            factors.append(RecommendationFactor("Ward coverage", 30, ward))
        elif not ward:
            score += 10
            factors.append(RecommendationFactor("Ward coverage", 10, "Unspecified ward"))
        else:
            factors.append(RecommendationFactor("Ward coverage", 0, "No"))

        workload = getattr(team, "current_workload", 0) or 0
        capacity = team.capacity or 1
        available = workload < capacity
        if available:
            score += 20
            factors.append(RecommendationFactor("Team available", 20, f"{workload}/{capacity}"))
        else:
            factors.append(RecommendationFactor("Team available", 0, "At capacity"))

        if workload <= max(1, capacity // 2):
            score += 10
            factors.append(RecommendationFactor("Low workload", 10, f"{workload} active tasks"))

        result = RecommendationResult(team_id=team.id, score=score, factors=factors)
        if best is None or score > best.score:
            best = result
            best_team = team

    if best is None:
        return RecommendationResult(team_id=None, score=0, factors=[])

    best.team_name = best_team.name
    best.team_workload = f"{getattr(best_team, 'current_workload', 0) or 0}/{best_team.capacity or 1}"
    return best