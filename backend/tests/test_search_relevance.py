"""Tests for search benchmark relevance metrics and SQL relevance sorting."""

from __future__ import annotations

from datetime import date
from unittest.mock import AsyncMock, MagicMock

import pytest
from app.api.routes.search import _build_relevance_score, _escape_like, search_events
from app.services.search.benchmark import (
    DEFAULT_BENCHMARK_CORPUS,
    DEFAULT_BENCHMARK_QUERIES,
    EvaluationReport,
    evaluate_retriever,
    weighted_lexical_rank,
)
from fastapi import HTTPException
from sqlalchemy.dialects import postgresql


def _make_fake_db() -> tuple[AsyncMock, list]:
    """Return a fake AsyncSession that records executed SQLAlchemy statements."""
    executed: list = []

    async def _execute(stmt):
        executed.append(stmt)
        result = MagicMock()
        if len(executed) == 1:
            result.scalar_one.return_value = 0
        else:
            scalars = MagicMock()
            scalars.all.return_value = []
            result.scalars.return_value = scalars
        return result

    db = AsyncMock()
    db.execute.side_effect = _execute
    return db, executed


class TestBenchmarkPrecisionCeiling:
    def test_precision_at_5_is_explained_by_relevant_count(self) -> None:
        report = evaluate_retriever(
            weighted_lexical_rank,
            DEFAULT_BENCHMARK_CORPUS,
            DEFAULT_BENCHMARK_QUERIES,
            k=5,
        )

        # 9 queries have 1 relevant doc and 1 query has 2 relevant docs -> 11 / 10 = 1.1
        assert report.num_queries == 10
        assert report.mean_relevant_count == pytest.approx(1.1)
        # (9 * (1/5) + 1 * (2/5)) / 10 = 2.2 / 10 = 0.22
        assert report.theoretical_max_precision_at_k == pytest.approx(0.22)
        assert report.mean_recall_at_k == pytest.approx(1.0)
        assert report.mean_ndcg_at_k == pytest.approx(1.0)
        assert report.mrr == pytest.approx(1.0)
        assert report.precision_at_1 == pytest.approx(1.0)
        assert report.mean_precision_at_k == pytest.approx(
            report.theoretical_max_precision_at_k
        )

    def test_empty_queries_zeroes_new_metrics(self) -> None:
        report = evaluate_retriever(weighted_lexical_rank, DEFAULT_BENCHMARK_CORPUS, (), k=5)
        assert report.num_queries == 0
        assert report.precision_at_1 == 0.0
        assert report.mean_relevant_count == 0.0
        assert report.theoretical_max_precision_at_k == 0.0

    def test_evaluation_report_new_fields_are_backward_compatible(self) -> None:
        report = EvaluationReport(
            k=5,
            num_queries=0,
            mean_precision_at_k=0.0,
            mean_recall_at_k=0.0,
            mean_ndcg_at_k=0.0,
            mrr=0.0,
            mean_latency_ms=0.0,
        )
        assert report.precision_at_1 == 0.0
        assert report.mean_relevant_count == 0.0
        assert report.theoretical_max_precision_at_k == 0.0


class TestSearchRelevanceSorting:
    def test_escape_like_escapes_backslash_percent_and_underscore(self) -> None:
        assert _escape_like(r"100%_match\test") == r"100\%\_match\\test"

    def test_build_relevance_score_compiles_parameterized_case(self) -> None:
        expr = _build_relevance_score(r"AI_Hack%2026\Pune")
        compiled = expr.compile(dialect=postgresql.dialect())
        sql = str(compiled)

        assert "CASE WHEN" in sql
        assert "lower(events.title) =" in sql
        assert "ILIKE" in sql
        assert "ESCAPE" in sql
        params = compiled.params
        assert r"ai_hack%2026\pune" in params.values()
        assert r"%AI\_Hack\%2026\\Pune%" in params.values()
        assert 100 in params.values()
        assert 60 in params.values()
        assert 35 in params.values()
        assert 15 in params.values()
        assert 0 in params.values()

    @pytest.mark.asyncio
    async def test_search_events_relevance_sort_with_wildcards(self) -> None:
        db, executed = _make_fake_db()
        response = await search_events(
            db=db,
            q=r"100%_match\test",
            category=None,
            event_type=None,
            tag=None,
            city=None,
            organizer=None,
            event_format=None,
            difficulty=None,
            start_from=None,
            start_to=None,
            deadline_before=None,
            has_prize=None,
            sort_by="relevance",
            sort_order="asc",
            page=1,
            page_size=20,
        )

        assert response.query == r"100%_match\test"
        assert response.engine == "postgresql"
        assert len(executed) == 2

        select_sql = str(executed[1].compile(dialect=postgresql.dialect()))
        assert "ORDER BY CASE WHEN" in select_sql
        assert "DESC" in select_sql
        assert "events.start_date ASC NULLS LAST" in select_sql
        assert "events.id ASC" in select_sql
        assert r"%100\%\_match\\test%" in executed[1].compile(dialect=postgresql.dialect()).params.values()

    @pytest.mark.asyncio
    @pytest.mark.parametrize("blank_q", [None, "", "   \t  "])
    async def test_search_events_relevance_sort_with_empty_query_falls_back(
        self,
        blank_q: str | None,
    ) -> None:
        db, executed = _make_fake_db()
        response = await search_events(
            db=db,
            q=blank_q,
            category=None,
            event_type=None,
            tag=None,
            city=None,
            organizer=None,
            event_format=None,
            difficulty=None,
            start_from=None,
            start_to=None,
            deadline_before=None,
            has_prize=None,
            sort_by="relevance",
            sort_order="asc",
            page=1,
            page_size=20,
        )

        assert response.query is None
        select_sql = str(executed[1].compile(dialect=postgresql.dialect()))
        assert "ORDER BY events.start_date ASC NULLS LAST, events.id ASC" in select_sql
        assert "CASE WHEN" not in select_sql

    @pytest.mark.asyncio
    async def test_search_events_invalid_date_range_raises_422(self) -> None:
        db, executed = _make_fake_db()
        with pytest.raises(HTTPException) as exc_info:
            await search_events(
                db=db,
                q="hackathon",
                category=None,
                event_type=None,
                tag=None,
                city=None,
                organizer=None,
                event_format=None,
                difficulty=None,
                start_from=date(2026, 6, 10),
                start_to=date(2026, 6, 1),
                deadline_before=None,
                has_prize=None,
                sort_by="relevance",
                sort_order="asc",
                page=1,
                page_size=20,
            )

        assert exc_info.value.status_code == 422
        assert executed == []
