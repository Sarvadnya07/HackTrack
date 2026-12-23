"""Deterministic, explainable scoring of one event against user signals."""

from dataclasses import dataclass
import math
from typing import Any

from app.services.recommendations.feature_builder import UserSignals
from app.services.recommendations.normalization import (
    clean_display,
    normalize_display_map,
    normalize_key,
)

# Engineering defaults for the first rules-based implementation. They are not
# trained probabilities and are documented as heuristic weights.
SKILL_WEIGHT = 0.45
SAVED_CATEGORY_WEIGHT = 0.25
SAVED_TYPE_WEIGHT = 0.15
CITY_WEIGHT = 0.15

WEIGHTS = {
    "skill_match": SKILL_WEIGHT,
    "saved_category_match": SAVED_CATEGORY_WEIGHT,
    "saved_type_match": SAVED_TYPE_WEIGHT,
    "city_match": CITY_WEIGHT,
}


@dataclass(frozen=True)
class RecommendationReason:
    code: str
    label: str
    matched_values: tuple[str, ...]


@dataclass(frozen=True)
class ScoredEvent:
    event: Any
    relevance_score: float
    reasons: tuple[RecommendationReason, ...]


def _bounded(value: float) -> float:
    if not math.isfinite(value):
        return 0.0
    return max(0.0, min(1.0, value))


def _event_skill_map(event: Any) -> dict[str, str]:
    """Union of required skills and tags, normalized and deduplicated."""
    combined = normalize_display_map(getattr(event, "required_skills", None))
    for key, display in normalize_display_map(getattr(event, "tags", None)).items():
        combined.setdefault(key, display)
    return combined


def _skill_component(event: Any, signals: UserSignals) -> tuple[float, RecommendationReason | None]:
    event_skills = _event_skill_map(event)
    if not signals.skills or not event_skills:
        return 0.0, None

    matched_keys = sorted(key for key in signals.skills if key in event_skills)
    if not matched_keys:
        return 0.0, None

    # Coverage of the event's declared skills/tags: bounded in (0, 1].
    component = len(matched_keys) / len(event_skills)
    matched_values = tuple(signals.skills[key] for key in matched_keys)
    reason = RecommendationReason(
        code="skill_match",
        label="Matches your profile skills",
        matched_values=matched_values,
    )
    return _bounded(component), reason


def _saved_category_component(
    event: Any, signals: UserSignals
) -> tuple[float, RecommendationReason | None]:
    category_key = normalize_key(getattr(event, "category", None))
    if not category_key:
        return 0.0, None
    preference = signals.category_preferences.get(category_key, 0.0)
    if preference <= 0:
        return 0.0, None
    display = signals.category_labels.get(category_key) or clean_display(
        getattr(event, "category", None)
    )
    reason = RecommendationReason(
        code="saved_category_match",
        label="Similar to categories of events you saved",
        matched_values=(display,),
    )
    return _bounded(preference), reason


def _saved_type_component(
    event: Any, signals: UserSignals
) -> tuple[float, RecommendationReason | None]:
    type_key = normalize_key(getattr(event, "event_type", None))
    if not type_key:
        return 0.0, None
    preference = signals.type_preferences.get(type_key, 0.0)
    if preference <= 0:
        return 0.0, None
    display = signals.type_labels.get(type_key) or clean_display(
        getattr(event, "event_type", None)
    )
    reason = RecommendationReason(
        code="saved_type_match",
        label="Matches event types you have saved",
        matched_values=(display,),
    )
    return _bounded(preference), reason


def _city_component(event: Any, signals: UserSignals) -> tuple[float, RecommendationReason | None]:
    # An online event has no physical city to match, even when a city field is
    # present in the record. Exact normalized city equality is used only for
    # offline or hybrid events.
    if not signals.city_key or getattr(event, "format", None) == "online":
        return 0.0, None
    event_city_key = normalize_key(getattr(event, "city", None))
    if not event_city_key or event_city_key != signals.city_key:
        return 0.0, None
    display = signals.city_display or clean_display(getattr(event, "city", None))
    reason = RecommendationReason(
        code="city_match",
        label="Takes place in your selected city",
        matched_values=(display,),
    )
    return 1.0, reason


def score_event(event: Any, signals: UserSignals) -> ScoredEvent:
    """Score one event from 0 to 1 and return only reasons backed by real matches."""
    components: list[tuple[float, RecommendationReason | None]] = [
        _skill_component(event, signals),
        _saved_category_component(event, signals),
        _saved_type_component(event, signals),
        _city_component(event, signals),
    ]

    total = 0.0
    reasons: list[RecommendationReason] = []
    for (component, reason), weight in zip(components, (
        SKILL_WEIGHT,
        SAVED_CATEGORY_WEIGHT,
        SAVED_TYPE_WEIGHT,
        CITY_WEIGHT,
    )):
        if component > 0 and reason is not None and reason.matched_values:
            total += weight * _bounded(component)
            reasons.append(reason)

    score = round(_bounded(total), 6)
    if score == 0:
        return ScoredEvent(event=event, relevance_score=0.0, reasons=())
    return ScoredEvent(event=event, relevance_score=score, reasons=tuple(reasons))
