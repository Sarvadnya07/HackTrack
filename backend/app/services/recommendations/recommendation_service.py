"""Recommendation orchestration and database failure boundary."""

from datetime import datetime, timezone
import uuid

from app.models.user import User
from app.repositories.recommendation_repository import (
    MAX_CANDIDATE_EVENTS,
    RecommendationRepository,
)
from app.services.recommendations.feature_builder import build_user_signals
from app.services.recommendations.ranking_engine import (
    RankedRecommendation,
    RecommendationMode,
    rank_events,
)


class RecommendationStorageError(Exception):
    pass


class RecommendationService:
    def __init__(self, repository: RecommendationRepository):
        self.repository = repository

    async def get_recommendations(
        self,
        user: User,
        *,
        page: int,
        page_size: int,
        category: str | None = None,
        event_type: str | None = None,
        city: str | None = None,
        difficulty: str | None = None,
        now: datetime | None = None,
    ) -> tuple[list[RankedRecommendation], int, RecommendationMode]:
        try:
            saved_events = await self.repository.list_saved_published_events(user.id)
            candidates = await self.repository.list_candidates(
                user.id,
                category=category,
                event_type=event_type,
                city=city,
                difficulty=difficulty,
                limit=MAX_CANDIDATE_EVENTS,
                now=now,
            )
        except Exception as error:  # noqa: BLE001 - repository boundary
            try:
                await self.repository.db.rollback()
            except Exception:  # noqa: BLE001 - preserve the original failure
                pass
            raise RecommendationStorageError() from error

        current_now = now or datetime.now(timezone.utc)
        signals = build_user_signals(user, saved_events)
        ranked, mode = rank_events(candidates, signals, now=current_now)

        total = len(ranked)
        start = (page - 1) * page_size
        return ranked[start:start + page_size], total, mode
