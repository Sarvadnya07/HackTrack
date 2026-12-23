"""Candidate eligibility, personalization mode and deterministic ranking."""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, datetime, timezone
from typing import Any, Literal

from app.services.events.event_service import EventService
from app.services.recommendations.feature_builder import UserSignals
from app.services.recommendations.scoring_engine import score_event

RecommendationMode = Literal["personalized", "fallback"]


@dataclass(frozen=True)
class RankedRecommendation:
    event: Any
    relevance_score: float
    reasons: tuple[Any, ...]


def is_eligible_event(
    event: Any,
    *,
    today: date | None = None,
    now: datetime | None = None,
) -> bool:
    """Use the canonical event lifecycle and schedule rules for eligibility."""
    if event is None or getattr(event, "status", None) != "published":
        return False
    current_now = now or datetime.now(timezone.utc)
    current_today = today or current_now.date()
    return not EventService.is_expired(event, today=current_today, now=current_now)


def _neutral_order_key(event: Any) -> tuple[bool, date, str]:
    """Upcoming first by date, undated last, UUID as the final tie-breaker."""
    start_date = getattr(event, "start_date", None)
    if not isinstance(start_date, date):
        start_date = None
    return (start_date is None, start_date or date.max, str(getattr(event, "id", "")))


def rank_events(
    events: Iterable[Any],
    signals: UserSignals,
    *,
    today: date | None = None,
    now: datetime | None = None,
) -> tuple[list[RankedRecommendation], RecommendationMode]:
    """Return ranked recommendations and an honest recommendation mode.

    Fallback mode is used only when the user has no usable personalization
    signal. In personalized mode, events with no real match are excluded instead
    of being presented with a fabricated reason.
    """
    eligible = [
        event
        for event in events
        if is_eligible_event(event, today=today, now=now)
    ]

    if not signals.has_personalization:
        ranked = [
            RankedRecommendation(event=event, relevance_score=0.0, reasons=())
            for event in sorted(eligible, key=_neutral_order_key)
        ]
        return ranked, "fallback"

    scored: list[RankedRecommendation] = []
    for event in eligible:
        result = score_event(event, signals)
        if result.relevance_score > 0 and result.reasons:
            scored.append(
                RankedRecommendation(
                    event=result.event,
                    relevance_score=result.relevance_score,
                    reasons=result.reasons,
                )
            )

    scored.sort(
        key=lambda item: (
            -item.relevance_score,
            *_neutral_order_key(item.event),
        )
    )
    return scored, "personalized"
