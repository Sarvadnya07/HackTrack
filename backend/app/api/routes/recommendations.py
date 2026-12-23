"""Authenticated rule-based event recommendations."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.core.permissions import get_current_active_user
from app.dependencies import DbDep
from app.logging_config import log_dependency_failure
from app.models.user import User
from app.repositories.recommendation_repository import RecommendationRepository
from app.schemas.event import EventPagination, EventRead
from app.schemas.recommendation import (
    RecommendationItem,
    RecommendationList,
    RecommendationReason,
)
from app.services.recommendations.recommendation_service import (
    RecommendationService,
    RecommendationStorageError,
)

router = APIRouter(prefix="/recommendations", tags=["recommendations"])

RECOMMENDATIONS_UNAVAILABLE = "Recommendations service temporarily unavailable"


@router.get("", response_model=RecommendationList)
async def get_recommendations(
    response: Response,
    db: DbDep,
    user: User = Depends(get_current_active_user),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    category: str | None = Query(None, max_length=100),
    event_type: str | None = Query(None, max_length=100),
    city: str | None = Query(None, max_length=120),
    difficulty: Literal["beginner", "intermediate", "advanced", "all_levels"] | None = None,
) -> RecommendationList:
    """Return eligible upcoming events ranked from the authenticated user's data."""
    response.headers["Cache-Control"] = "no-store"
    service = RecommendationService(RecommendationRepository(db))
    try:
        ranked, total, mode = await service.get_recommendations(
            user,
            page=page,
            page_size=page_size,
            category=category,
            event_type=event_type,
            city=city,
            difficulty=difficulty,
        )
    except RecommendationStorageError as error:
        log_dependency_failure(
            "recommendations.list",
            "postgresql",
            error.__cause__ or error,
            route="/recommendations",
            method="GET",
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=RECOMMENDATIONS_UNAVAILABLE,
            headers={"Retry-After": "5"},
        ) from None

    items = [
        RecommendationItem(
            event=EventRead.model_validate(item.event),
            relevance_score=item.relevance_score,
            reasons=[
                RecommendationReason(
                    code=reason.code,
                    label=reason.label,
                    matched_values=list(reason.matched_values),
                )
                for reason in item.reasons
            ],
        )
        for item in ranked
    ]
    return RecommendationList(
        data=items,
        pagination=EventPagination(
            page=page,
            page_size=page_size,
            total=total,
            has_next=page * page_size < total,
        ),
        recommendation_mode=mode,
    )
