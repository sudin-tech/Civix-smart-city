"""Unit tests for the explainable priority engine."""

from __future__ import annotations

from app.services.categories import CATEGORIES
from app.services.priority import calculate_priority, priority_level
from tests.helpers import valid_waste_details


def test_low_base_score_without_risk_factors():
    details = {
        **valid_waste_details(),
        "size": "Small",
        "blocking_road": "No",
        "blocking_drainage": "No",
        "near_school": "No",
        "near_hospital": "No",
        "near_water": "No",
        "duration": "Less than a day",
    }
    result = calculate_priority("WASTE", details)
    assert result.score < 30
    assert result.level == "LOW"


def test_critical_waste_with_road_blocking_and_capacity():
    details = {
        **valid_waste_details(),
        "size": "Very large",
        "blocking_road": "Yes",
        "blocking_drainage": "Yes",
    }
    result = calculate_priority("WASTE", details)
    assert result.score >= 60
    labels = [r.label for r in result.reasons]
    assert any("Blocking a road" in label for label in labels)
    assert result.level in ("HIGH", "CRITICAL")


def test_photo_evidence_boosts_score_and_is_explainable():
    details = valid_waste_details()
    without = calculate_priority("WASTE", details)
    with_photo = calculate_priority("WASTE", details, has_photo=True)
    assert with_photo.score == without.score + 5
    assert any(r.label == "Photo evidence" for r in with_photo.reasons)


def test_thresholds():
    assert priority_level(79) == "HIGH"
    assert priority_level(80) == "CRITICAL"
    assert priority_level(60) == "HIGH"
    assert priority_level(59) == "MEDIUM"
    assert priority_level(30) == "MEDIUM"


def test_water_pollution_high_severity():
    details = {
        "issue_type": "Sewage leakage",
        "drainage_blocked": "Yes",
        "sewage_visible": "Yes",
        "water_overflowing": "Yes",
        "road_affected": "No",
        "water_body_affected": "Yes",
        "duration": "More than 7 days",
    }
    result = calculate_priority("WATER_DRAINAGE", details)
    assert result.score >= 60


def test_unknown_category_scores_zero():
    result = calculate_priority("BANANA", {"x": "y"})
    assert result.score == 0
    assert result.level == "LOW"


def test_all_categories_have_schema_questions():
    for cat in CATEGORIES:
        assert cat.questions, f"{cat.code} has no questions"
        for q in cat.questions:
            if q.required:
                assert q.key, f"required question in {cat.code} lacks a key"
            if q.type in ("select", "radio"):
                assert q.options, f"{cat.code}.{q.key} has no options"