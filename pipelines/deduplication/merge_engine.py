"""Deterministic event merging preserving non-null fields and source provenance."""

from __future__ import annotations

from pipelines.deduplication.event_similarity import are_duplicate_events


def merge_event_pair(primary: dict, incoming: dict) -> dict:
    """Merge incoming normalized event fields into primary without losing provenance."""
    merged = dict(primary)

    # Prefer longer, richer description when both exist.
    desc_a = primary.get("description") or ""
    desc_b = incoming.get("description") or ""
    if len(desc_b) > len(desc_a):
        merged["description"] = desc_b

    for field in (
        "event_type",
        "difficulty",
        "start_date",
        "end_date",
        "registration_deadline",
        "venue",
        "address",
        "city",
        "state",
        "country",
        "pincode",
        "location",
        "prize_pool",
        "organizer",
        "organizer_url",
        "registration_url",
        "cover_image_url",
        "source_url",
        "latitude",
        "longitude",
        "location_precision",
        "location_source",
    ):
        if not merged.get(field) and incoming.get(field):
            merged[field] = incoming[field]

    # Merge list fields preserving order and uniqueness (case-insensitive).
    for list_field in ("tags", "required_skills"):
        seen: set[str] = set()
        combined: list[str] = []
        for item in [*(primary.get(list_field) or []), *(incoming.get(list_field) or [])]:
            if not item:
                continue
            key = str(item).strip().lower()
            if key and key not in seen:
                seen.add(key)
                combined.append(str(item).strip())
        merged[list_field] = combined

    sources: list[str] = []
    for src in [
        *(primary.get("sources") or ([primary["source_platform"]] if primary.get("source_platform") else [])),
        *(incoming.get("sources") or ([incoming["source_platform"]] if incoming.get("source_platform") else [])),
    ]:
        if src and src not in sources:
            sources.append(src)
    if sources:
        merged["sources"] = sources

    return merged


def deduplicate_events(events: list[dict], *, title_threshold: float = 0.85) -> list[dict]:
    """Deduplicate and merge a batch of normalized event records."""
    result: list[dict] = []
    for incoming in events:
        if not incoming.get("title"):
            continue
        matched_idx = None
        for idx, existing in enumerate(result):
            if are_duplicate_events(existing, incoming, title_threshold=title_threshold):
                matched_idx = idx
                break
        if matched_idx is not None:
            result[matched_idx] = merge_event_pair(result[matched_idx], incoming)
        else:
            result.append(dict(incoming))
    return result
