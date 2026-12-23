"""Pure unit tests for the deterministic recommendation engine."""

from datetime import date, datetime, timedelta, timezone
import math
from types import SimpleNamespace
from uuid import UUID

from app.services.recommendations.feature_builder import build_user_signals
from app.services.recommendations.normalization import (
    normalize_key,
    normalize_values,
    normalize_display_map,
)
from app.services.recommendations.ranking_engine import (
    is_eligible_event,
    rank_events,
)
from app.services.recommendations.scoring_engine import (
    CITY_WEIGHT,
    SAVED_CATEGORY_WEIGHT,
    SAVED_TYPE_WEIGHT,
    SKILL_WEIGHT,
    score_event,
)

NOW = datetime(2026, 12, 17, 12, 0, tzinfo=timezone.utc)
TODAY = NOW.date()
_UNSET = object()


def make_event(
    *,
    event_id: str | None = None,
    title: str = "Event",
    status: str = "published",
    category: str | None = "Hackathon",
    event_type: str | None = "hackathon",
    tags: object = None,
    required_skills: object = None,
    city: str | None = "Pune",
    format: str = "offline",
    start_date: date | None | object = _UNSET,
    end_date: date | None | object = _UNSET,
    registration_deadline: datetime | None = None,
):
    return SimpleNamespace(
        id=UUID(event_id) if event_id else UUID("00000000-0000-0000-0000-000000000010"),
        title=title,
        status=status,
        category=category,
        event_type=event_type,
        tags=[] if tags is None else tags,
        required_skills=[] if required_skills is None else required_skills,
        city=city,
        format=format,
        start_date=(TODAY + timedelta(days=10)) if start_date is _UNSET else start_date,
        end_date=(TODAY + timedelta(days=12)) if end_date is _UNSET else end_date,
        registration_deadline=registration_deadline,
    )


def make_user(*, skills=None, city=None):
    return SimpleNamespace(id=UUID("00000000-0000-0000-0000-000000000001"), skills=skills or [], city=city)


def test_normalization_handles_case_whitespace_duplicates_separators_and_empty_values():
    assert normalize_key("  AI / ML ") == "aiml"
    assert normalize_key("ai-ml") == normalize_key("AI_ML") == normalize_key("AI ML") == "aiml"
    assert normalize_key("Node.js") == normalize_key("node-js") == "nodejs"
    assert normalize_key(None) == ""
    assert normalize_key("   ") == ""
    assert normalize_key(123) == ""
    assert normalize_key("C") != normalize_key("C++")
    assert normalize_key("C") != normalize_key("C#")
    assert normalize_key("C++") == "c++"

    values = normalize_values([" Python ", "python", "Machine-Learning", "", None, "AI/ML"])
    assert values == [
        ("python", "Python"),
        ("machinelearning", "Machine-Learning"),
        ("ai", "AI"),
        ("ml", "ML"),
    ]
    assert normalize_display_map(None) == {}
    assert normalize_display_map("Python, FastAPI") == {"python": "Python", "fastapi": "FastAPI"}


def test_skill_matching_is_exact_and_prevents_substring_false_positives():
    user = make_user(skills=["C", "Java"])
    cpp_event = make_event(required_skills=[], tags=["C++", "JavaScript"])
    scored = score_event(cpp_event, build_user_signals(user, []))
    assert scored.relevance_score == 0.0
    assert scored.reasons == ()

    python_event = make_event(required_skills=["Python"], tags=["C++"])
    python_user = make_user(skills=["Python", "C"])
    scored = score_event(python_event, build_user_signals(python_user, []))
    # One of two event terms matched; "C" must not match "C++".
    assert scored.relevance_score == round(SKILL_WEIGHT * 0.5, 6)
    assert [(reason.code, reason.matched_values) for reason in scored.reasons] == [
        ("skill_match", ("Python",)),
    ]


def test_skill_duplicates_do_not_inflate_score_and_missing_fields_score_zero():
    event = make_event(required_skills=["Python"], tags=[])
    user = make_user(skills=["Python", "python", " PYTHON "])
    signals = build_user_signals(user, [])
    scored = score_event(event, signals)
    assert scored.relevance_score == SKILL_WEIGHT
    assert scored.reasons[0].matched_values == ("Python",)

    empty = score_event(make_event(required_skills=None, tags=None), signals)
    assert empty.relevance_score == 0.0
    assert empty.reasons == ()
    assert score_event(make_event(tags=None, required_skills=None), build_user_signals(make_user(), [])).relevance_score == 0.0


def test_city_match_requires_normalized_exact_city_and_physical_format():
    signals = build_user_signals(make_user(city="  pune "), [])
    offline = score_event(make_event(city="PUNE", format="offline"), signals)
    assert offline.relevance_score == CITY_WEIGHT
    assert [(reason.code, reason.matched_values) for reason in offline.reasons] == [
        ("city_match", ("pune",)),
    ]

    hybrid = score_event(make_event(city="Pune", format="hybrid"), signals)
    assert hybrid.relevance_score == CITY_WEIGHT

    online = score_event(make_event(city="Pune", format="online"), signals)
    assert online.relevance_score == 0.0 and online.reasons == ()

    assert score_event(make_event(city="Punee"), signals).relevance_score == 0.0
    assert score_event(make_event(city=None), signals).relevance_score == 0.0
    assert score_event(make_event(city="Pune"), build_user_signals(make_user(city=None), [])).relevance_score == 0.0


def test_saved_category_preference_uses_smoothed_repeated_history_and_ignores_invalid_rows():
    saved = [
        make_event(event_id="00000000-0000-0000-0000-000000000101", category="Conference", event_type="conference"),
        make_event(event_id="00000000-0000-0000-0000-000000000102", category="Conference", event_type="conference"),
    ]
    signals = build_user_signals(make_user(), saved)
    assert signals.category_preferences["conference"] == 0.5
    assert signals.type_preferences["conference"] == 0.5

    matched = score_event(make_event(category="Conference", event_type="conference"), signals)
    assert matched.relevance_score == round(
        SAVED_CATEGORY_WEIGHT * 0.5 + SAVED_TYPE_WEIGHT * 0.5, 6
    )
    assert [reason.code for reason in matched.reasons] == [
        "saved_category_match",
        "saved_type_match",
    ]
    assert matched.reasons[0].matched_values == ("Conference",)

    unrelated = score_event(make_event(category="Hackathon", event_type="hackathon"), signals)
    assert unrelated.relevance_score == 0.0

    one_saved = build_user_signals(
        make_user(), [make_event(event_id="00000000-0000-0000-0000-000000000103", category="Workshop", event_type="workshop")]
    )
    assert one_saved.category_preferences["workshop"] == round(1 / 3, 6)
    assert signals.category_preferences["conference"] > one_saved.category_preferences["workshop"]

    # Duplicate event identifiers count once. Cancelled, draft, completed and malformed records are ignored.
    duplicate_history = [saved[0], saved[0], None, SimpleNamespace(), SimpleNamespace(
        id=UUID("00000000-0000-0000-0000-000000000104"), status="cancelled", category="Workshop", event_type="workshop"
    ), SimpleNamespace(
        id=UUID("00000000-0000-0000-0000-000000000105"), status="draft", category="Workshop", event_type="workshop"
    ), SimpleNamespace(
        id=UUID("00000000-0000-0000-0000-000000000106"), status="completed", category="Workshop", event_type="workshop"
    ), SimpleNamespace(
        id=UUID("00000000-0000-0000-0000-000000000107"), status="published", category=None, event_type=123
    )]
    deduped = build_user_signals(make_user(), duplicate_history)
    assert deduped.category_preferences == {"conference": round(1 / 3, 6)}
    assert deduped.type_preferences == {"conference": round(1 / 3, 6)}


def test_weighted_score_combines_all_components_with_bounded_math():
    user = make_user(skills=["Python", "AI"], city="Pune")
    saved = [
        make_event(event_id="00000000-0000-0000-0000-000000000201", category="Hackathon", event_type="hackathon"),
        make_event(event_id="00000000-0000-0000-0000-000000000202", category="Hackathon", event_type="hackathon"),
    ]
    signals = build_user_signals(user, saved)
    event = make_event(
        category="Hackathon",
        event_type="hackathon",
        required_skills=["Python"],
        tags=["AI"],
        city="Pune",
        format="offline",
    )
    scored = score_event(event, signals)
    expected = SKILL_WEIGHT + SAVED_CATEGORY_WEIGHT * 0.5 + SAVED_TYPE_WEIGHT * 0.5 + CITY_WEIGHT
    assert scored.relevance_score == round(expected, 6)
    assert [reason.code for reason in scored.reasons] == [
        "skill_match",
        "saved_category_match",
        "saved_type_match",
        "city_match",
    ]
    assert math.isfinite(scored.relevance_score)
    assert 0.0 <= scored.relevance_score <= 1.0


def test_zero_scores_are_not_presented_as_personalized_matches():
    user = make_user(skills=["Python"], city=None)
    signals = build_user_signals(user, [])
    events = [make_event(required_skills=["Rust"], tags=[], city="Pune")]
    ranked, mode = rank_events(events, signals, now=NOW)
    assert mode == "personalized"
    assert ranked == []


def test_cold_start_fallback_uses_honest_neutral_date_order_and_lifecycle_rules():
    signals = build_user_signals(make_user(), [])
    assert signals.has_personalization is False
    events = [
        make_event(event_id="00000000-0000-0000-0000-000000000303", title="Later", start_date=TODAY + timedelta(days=20), end_date=TODAY + timedelta(days=21)),
        make_event(event_id="00000000-0000-0000-0000-000000000302", title="Undated", start_date=None, end_date=None),
        make_event(event_id="00000000-0000-0000-0000-000000000301", title="Earlier", start_date=TODAY + timedelta(days=5), end_date=TODAY + timedelta(days=6)),
        make_event(event_id="00000000-0000-0000-0000-000000000304", title="Draft", status="draft"),
        make_event(event_id="00000000-0000-0000-0000-000000000305", title="Cancelled", status="cancelled"),
        make_event(event_id="00000000-0000-0000-0000-000000000306", title="Completed", status="completed"),
        make_event(event_id="00000000-0000-0000-0000-000000000307", title="Past end", end_date=TODAY - timedelta(days=1)),
        make_event(event_id="00000000-0000-0000-0000-000000000308", title="Deadline passed", registration_deadline=NOW - timedelta(seconds=1)),
    ]
    ranked, mode = rank_events(events, signals, now=NOW)
    assert mode == "fallback"
    assert [item.event.title for item in ranked] == ["Earlier", "Later", "Undated"]
    assert all(item.relevance_score == 0.0 and item.reasons == () for item in ranked)


def test_eligibility_uses_published_status_schedule_dates_and_deadline():
    assert is_eligible_event(make_event(registration_deadline=NOW + timedelta(days=1)), now=NOW) is True
    assert is_eligible_event(make_event(status="draft"), now=NOW) is False
    assert is_eligible_event(make_event(status="cancelled"), now=NOW) is False
    assert is_eligible_event(make_event(status="completed"), now=NOW) is False
    assert is_eligible_event(make_event(end_date=TODAY), now=NOW) is True
    assert is_eligible_event(make_event(end_date=TODAY - timedelta(days=1)), now=NOW) is False
    assert is_eligible_event(make_event(registration_deadline=NOW - timedelta(seconds=1)), now=NOW) is False
    assert is_eligible_event(make_event(end_date=None, registration_deadline=None), now=NOW) is True
    naive_deadline = datetime(2026, 12, 16, 12, 0)
    assert is_eligible_event(make_event(registration_deadline=naive_deadline), now=NOW) is False


def test_ranking_is_deterministic_with_stable_score_date_and_uuid_tie_breakers():
    user = make_user(skills=["Python"], city="Pune")
    signals = build_user_signals(user, [])
    same_date = TODAY + timedelta(days=10)
    events = [
        make_event(event_id="00000000-0000-0000-0000-000000000403", title="Higher UUID", required_skills=["Python"], city="Mumbai", start_date=same_date, end_date=same_date),
        make_event(event_id="00000000-0000-0000-0000-000000000401", title="Lower UUID", required_skills=["Python"], city="Mumbai", start_date=same_date, end_date=same_date),
        make_event(event_id="00000000-0000-0000-0000-000000000402", title="Earlier date", required_skills=["Python"], city="Mumbai", start_date=TODAY + timedelta(days=5), end_date=TODAY + timedelta(days=6)),
        make_event(event_id="00000000-0000-0000-0000-000000000404", title="Best score", required_skills=["Python"], tags=[], city="Pune", format="offline"),
    ]
    first, mode = rank_events(events, signals, now=NOW)
    second, second_mode = rank_events(list(reversed(events)), signals, now=NOW)
    assert mode == second_mode == "personalized"
    assert [item.event.title for item in first] == [
        "Best score",
        "Earlier date",
        "Lower UUID",
        "Higher UUID",
    ]
    assert [item.event.id for item in first] == [item.event.id for item in second]
    assert [item.relevance_score for item in first] == [item.relevance_score for item in second]


def test_malformed_event_values_never_produce_nan_or_infinite_scores():
    user = make_user(skills=["Python", "AI"], city=123)
    signals = build_user_signals(user, [])
    malformed_event = SimpleNamespace(
        id=UUID("00000000-0000-0000-0000-000000000501"),
        status="published",
        category=None,
        event_type=None,
        tags="Python; AI",
        required_skills=123,
        city=None,
        format="offline",
        start_date=None,
        end_date=None,
        registration_deadline=None,
    )
    scored = score_event(malformed_event, signals)
    assert math.isfinite(scored.relevance_score)
    assert 0.0 <= scored.relevance_score <= 1.0
    assert scored.relevance_score == SKILL_WEIGHT
