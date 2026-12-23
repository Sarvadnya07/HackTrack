"""Extract genuine personalization signals from a user and saved events."""

from collections import Counter
from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import Any

from app.services.recommendations.normalization import (
    clean_display,
    normalize_display_map,
    normalize_key,
)

# Smoothed frequency prevents one saved event from giving a category or type a
# perfect score, while repeated saves still rank above isolated saves:
# count / (count + 2) gives 1 -> 0.33, 2 -> 0.50, 5 -> 0.71.
PREFERENCE_SMOOTHING = 2.0


@dataclass(frozen=True)
class UserSignals:
    skills: dict[str, str] = field(default_factory=dict)
    city_key: str | None = None
    city_display: str | None = None
    category_preferences: dict[str, float] = field(default_factory=dict)
    category_labels: dict[str, str] = field(default_factory=dict)
    type_preferences: dict[str, float] = field(default_factory=dict)
    type_labels: dict[str, str] = field(default_factory=dict)

    @property
    def has_personalization(self) -> bool:
        return bool(
            self.skills
            or self.city_key
            or self.category_preferences
            or self.type_preferences
        )


def _smoothed_preferences(
    counts: Counter[str], labels: dict[str, str]
) -> tuple[dict[str, float], dict[str, str]]:
    scores: dict[str, float] = {}
    output_labels: dict[str, str] = {}
    for key in sorted(counts):
        count = counts[key]
        scores[key] = round(count / (count + PREFERENCE_SMOOTHING), 6)
        output_labels[key] = labels[key]
    return scores, output_labels


def build_user_signals(user: Any, saved_events: Iterable[Any] | None) -> UserSignals:
    """Build user signals from persisted profile fields and published saved events.

    Saved cancelled, completed, draft or malformed records are ignored. Duplicate
    saved event identifiers are counted once even if a caller passes duplicates.
    """
    skills = normalize_display_map(getattr(user, "skills", None))
    city_display = clean_display(getattr(user, "city", None)) or None
    city_key = normalize_key(city_display)

    category_counts: Counter[str] = Counter()
    type_counts: Counter[str] = Counter()
    category_labels: dict[str, str] = {}
    type_labels: dict[str, str] = {}
    seen_event_ids: set[str] = set()

    for saved_event in saved_events or []:
        if saved_event is None:
            continue
        event_id = getattr(saved_event, "id", None)
        if event_id is not None:
            event_key = str(event_id)
            if event_key in seen_event_ids:
                continue
            seen_event_ids.add(event_key)
        if getattr(saved_event, "status", None) != "published":
            continue

        category_display = clean_display(getattr(saved_event, "category", None))
        category_key = normalize_key(category_display)
        if category_key:
            category_counts[category_key] += 1
            category_labels.setdefault(category_key, category_display)

        type_display = clean_display(getattr(saved_event, "event_type", None))
        type_key = normalize_key(type_display)
        if type_key:
            type_counts[type_key] += 1
            type_labels.setdefault(type_key, type_display)

    category_preferences, category_labels = _smoothed_preferences(
        category_counts, category_labels
    )
    type_preferences, type_labels = _smoothed_preferences(type_counts, type_labels)

    return UserSignals(
        skills=skills,
        city_key=city_key or None,
        city_display=city_display,
        category_preferences=category_preferences,
        category_labels=category_labels,
        type_preferences=type_preferences,
        type_labels=type_labels,
    )
