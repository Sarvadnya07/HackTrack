"""Unit tests for Search/RAG evaluation benchmark and geospatial distance helpers."""

from __future__ import annotations

import math
from types import SimpleNamespace

import pytest
from app.services.geocoding.distance import (
    bounding_box_for_radius,
    haversine_km,
    sort_events_by_distance,
)
from app.services.search.benchmark import (
    DEFAULT_BENCHMARK_CORPUS,
    DEFAULT_BENCHMARK_QUERIES,
    evaluate_retriever,
    naive_substring_rank,
    ndcg_at_k,
    precision_at_k,
    recall_at_k,
    reciprocal_rank,
    verify_citations,
    weighted_lexical_rank,
)


class TestSearchMetrics:
    def test_precision_recall_ndcg_mrr_exact_values(self) -> None:
        retrieved = ["a", "b", "c", "d", "e"]
        relevant = frozenset({"b", "d"})

        assert precision_at_k(retrieved, relevant, k=4) == pytest.approx(0.5)
        assert recall_at_k(retrieved, relevant, k=4) == pytest.approx(1.0)
        assert recall_at_k(retrieved, relevant, k=2) == pytest.approx(0.5)
        assert reciprocal_rank(retrieved, relevant) == pytest.approx(0.5)

        expected_dcg = (1.0 / math.log2(3)) + (1.0 / math.log2(5))
        expected_idcg = (1.0 / math.log2(2)) + (1.0 / math.log2(3))
        assert ndcg_at_k(retrieved, relevant, k=5) == pytest.approx(
            expected_dcg / expected_idcg
        )

    def test_metric_edge_cases(self) -> None:
        assert precision_at_k([], frozenset({"a"}), k=5) == 0.0
        assert recall_at_k(["a"], frozenset(), k=5) == 0.0
        assert ndcg_at_k(["a", "b"], frozenset(), k=5) == 0.0
        assert reciprocal_rank(["x", "y"], frozenset({"z"})) == 0.0

        with pytest.raises(ValueError):
            precision_at_k(["a"], frozenset({"a"}), k=0)
        with pytest.raises(ValueError):
            recall_at_k(["a"], frozenset({"a"}), k=-1)
        with pytest.raises(ValueError):
            ndcg_at_k(["a"], frozenset({"a"}), k=0)

    def test_verify_citations(self) -> None:
        assert verify_citations([], ["a", "b"]) == 1.0
        assert verify_citations(["a", "b"], ["a", "b", "c"]) == pytest.approx(1.0)
        assert verify_citations(["a", "hallucinated"], ["a", "b"]) == pytest.approx(0.5)
        assert verify_citations(["x", "y"], ["a", "b"]) == pytest.approx(0.0)


class TestSearchBenchmark:
    def test_weighted_lexical_meets_or_beats_naive_substring(self) -> None:
        naive_report = evaluate_retriever(
            naive_substring_rank,
            DEFAULT_BENCHMARK_CORPUS,
            DEFAULT_BENCHMARK_QUERIES,
            k=5,
        )
        weighted_report = evaluate_retriever(
            weighted_lexical_rank,
            DEFAULT_BENCHMARK_CORPUS,
            DEFAULT_BENCHMARK_QUERIES,
            k=5,
        )

        assert weighted_report.num_queries == len(DEFAULT_BENCHMARK_QUERIES)
        assert naive_report.num_queries == len(DEFAULT_BENCHMARK_QUERIES)
        assert weighted_report.k == 5
        assert weighted_report.mean_latency_ms >= 0.0
        assert naive_report.mean_latency_ms >= 0.0
        assert weighted_report.mean_ndcg_at_k >= naive_report.mean_ndcg_at_k


class TestGeospatialDistance:
    def test_haversine_same_point_is_zero(self) -> None:
        assert haversine_km(18.5308, 73.8475, 18.5308, 73.8475) == 0.0

    def test_haversine_pune_shivajinagar_to_hinjewadi(self) -> None:
        # Shivajinagar (18.5308, 73.8475) to Hinjewadi (18.5913, 73.7389)
        dist = haversine_km(18.5308, 73.8475, 18.5913, 73.7389)
        assert 12.0 <= dist <= 15.0

    @pytest.mark.parametrize(
        ("lat1", "lon1", "lat2", "lon2"),
        [
            (91.0, 73.8, 18.5, 73.8),
            (-91.0, 73.8, 18.5, 73.8),
            (18.5, 181.0, 18.5, 73.8),
            (18.5, -181.0, 18.5, 73.8),
            (18.5, 73.8, math.nan, 73.8),
            (18.5, 73.8, 18.5, math.inf),
        ],
    )
    def test_haversine_invalid_coordinates_raise(
        self,
        lat1: float,
        lon1: float,
        lat2: float,
        lon2: float,
    ) -> None:
        with pytest.raises(ValueError):
            haversine_km(lat1, lon1, lat2, lon2)

    def test_bounding_box_normal_and_clamped(self) -> None:
        west, south, east, north = bounding_box_for_radius(18.5204, 73.8567, 10.0)
        assert -180.0 <= west < 73.8567 < east <= 180.0
        assert -90.0 <= south < 18.5204 < north <= 90.0

        # Near North Pole and antimeridian clamps safely to valid WGS84 bounds.
        pole_box = bounding_box_for_radius(89.5, 179.5, 200.0)
        assert pole_box == (-180.0, pytest.approx(89.5 - math.degrees(200.0 / 6371.0088)), 180.0, 90.0)

        # Antimeridian without hitting a pole clamps east to 180.0.
        anti_w, anti_s, anti_e, anti_n = bounding_box_for_radius(0.0, 179.9, 50.0)
        assert anti_e == 180.0
        assert anti_w < 179.9
        assert -90.0 <= anti_s < 0.0 < anti_n <= 90.0

        with pytest.raises(ValueError):
            bounding_box_for_radius(18.5, 73.8, -5.0)

    def test_sort_events_by_distance_handles_missing_coordinates(self) -> None:
        origin_lat, origin_lon = 18.5308, 73.8475  # Shivajinagar, Pune
        near = SimpleNamespace(id="baner", latitude=18.5590, longitude=73.7868)
        far = SimpleNamespace(id="mumbai", latitude=19.0760, longitude=72.8777)
        no_coords = SimpleNamespace(id="online", latitude=None, longitude=None)
        partial_coords = SimpleNamespace(id="partial", latitude=18.52, longitude=None)

        events = [far, no_coords, near, partial_coords]

        # Without max_distance_km: keep missing-coord events at the end with None.
        all_sorted = sort_events_by_distance(events, origin_lat, origin_lon)
        assert [evt.id for evt, _ in all_sorted] == [
            "baner",
            "mumbai",
            "online",
            "partial",
        ]
        assert all_sorted[0][1] is not None and all_sorted[1][1] is not None
        assert all_sorted[0][1] < all_sorted[1][1]
        assert all_sorted[2][1] is None
        assert all_sorted[3][1] is None

        # With strict max_distance_km: exclude missing-coord and out-of-range events.
        filtered = sort_events_by_distance(
            events,
            origin_lat,
            origin_lon,
            max_distance_km=25.0,
        )
        assert [evt.id for evt, _ in filtered] == ["baner"]
        assert filtered[0][1] is not None and filtered[0][1] <= 25.0
