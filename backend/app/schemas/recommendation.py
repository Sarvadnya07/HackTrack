"""Recommendation API response contracts."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.event import EventPagination, EventRead

RecommendationMode = Literal["personalized", "fallback"]
ReasonCode = Literal[
    "skill_match",
    "city_match",
    "saved_category_match",
    "saved_type_match",
]


class RecommendationReason(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: ReasonCode
    label: str
    matched_values: list[str]


class RecommendationItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event: EventRead
    # Heuristic 0..1 rule-based score, not a probability or a prediction.
    relevance_score: float = Field(ge=0.0, le=1.0)
    reasons: list[RecommendationReason]


class RecommendationList(BaseModel):
    model_config = ConfigDict(extra="forbid")

    data: list[RecommendationItem]
    pagination: EventPagination
    recommendation_mode: RecommendationMode
