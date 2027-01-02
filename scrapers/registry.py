"""Central registry and policy catalog of HackTrack event source adapters."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from scrapers.common.base_scraper import BaseScraper
from scrapers.sources.devpost_scraper import DevpostScraper
from scrapers.sources.ics_scraper import IcsFeedScraper
from scrapers.sources.kaggle_scraper import KaggleScraper
from scrapers.sources.pune_college_scraper import PuneCollegeJsonLdScraper
from scrapers.sources.townscript_scraper import TownscriptScraper

PolicyStatus = Literal["approved", "opt_in", "requires_permission", "blocked"]
VALID_POLICY_STATUSES: frozenset[str] = frozenset({"approved", "opt_in", "requires_permission", "blocked"})


@dataclass(frozen=True)
class SourceMetadata:
    name: str
    label: str
    source_type: str
    policy_status: PolicyStatus
    enabled_by_default: bool
    freshness_sla_hours: int
    access_notes: str
    region: str

    def __post_init__(self) -> None:
        if self.policy_status not in VALID_POLICY_STATUSES:
            raise ValueError(
                f"Invalid policy_status {self.policy_status!r} for source {self.name!r}. "
                f"Expected one of: {', '.join(sorted(VALID_POLICY_STATUSES))}"
            )


SOURCE_CATALOG: dict[str, SourceMetadata] = {
    "kaggle": SourceMetadata(
        name="kaggle",
        label="Kaggle",
        source_type="api",
        policy_status="approved",
        enabled_by_default=True,
        freshness_sla_hours=24,
        access_notes="Official Kaggle competitions API; requires KAGGLE_USERNAME and KAGGLE_KEY env vars.",
        region="global",
    ),
    "devpost": SourceMetadata(
        name="devpost",
        label="Devpost",
        source_type="import_only",
        policy_status="blocked",
        enabled_by_default=False,
        freshness_sla_hours=24,
        access_notes="Devpost ToS prohibits automated scraping. Parser retained for authorized exports/submissions only.",
        region="global",
    ),
    "townscript": SourceMetadata(
        name="townscript",
        label="Townscript",
        source_type="api",
        policy_status="requires_permission",
        enabled_by_default=False,
        freshness_sla_hours=24,
        access_notes="Requires official Townscript partner API token (90-day expiry).",
        region="india",
    ),
    "pune_college": SourceMetadata(
        name="pune_college",
        label="Pune College JSON-LD",
        source_type="json_ld",
        policy_status="opt_in",
        enabled_by_default=False,
        freshness_sla_hours=72,
        access_notes="Opt-in public college calendar pages publishing schema.org/Event JSON-LD.",
        region="pune",
    ),
    "ics_feed": SourceMetadata(
        name="ics_feed",
        label="Public ICS Feeds",
        source_type="ics",
        policy_status="opt_in",
        enabled_by_default=False,
        freshness_sla_hours=48,
        access_notes="Opt-in RFC 5545 public calendar feeds configured via HACKTRACK_ICS_FEED_URLS.",
        region="pune",
    ),
    "unstop": SourceMetadata(
        name="unstop",
        label="Unstop",
        source_type="platform",
        policy_status="requires_permission",
        enabled_by_default=False,
        freshness_sla_hours=24,
        access_notes="Written permission or official partner API access required before ingestion is enabled.",
        region="india",
    ),
}

SCRAPER_REGISTRY: dict[str, type[BaseScraper]] = {
    "kaggle": KaggleScraper,
    "devpost": DevpostScraper,
    "townscript": TownscriptScraper,
    "pune_college": PuneCollegeJsonLdScraper,
    "ics_feed": IcsFeedScraper,
}


def list_sources() -> list[str]:
    return sorted(SCRAPER_REGISTRY.keys())


def list_source_catalog() -> list[SourceMetadata]:
    return [SOURCE_CATALOG[key] for key in sorted(SOURCE_CATALOG.keys())]


def get_source_metadata(name: str) -> SourceMetadata:
    meta = SOURCE_CATALOG.get(name)
    if meta is None:
        raise ValueError(f"Unknown source metadata: {name}. Available: {', '.join(sorted(SOURCE_CATALOG.keys()))}")
    return meta


def get_scraper(name: str) -> BaseScraper:
    cls = SCRAPER_REGISTRY.get(name)
    if cls is None:
        raise ValueError(f"Unknown scraper source: {name}. Available: {', '.join(list_sources())}")
    return cls()
