"""Central registry of permitted HackTrack event source adapters."""

from __future__ import annotations

from scrapers.common.base_scraper import BaseScraper
from scrapers.sources.devpost_scraper import DevpostScraper
from scrapers.sources.pune_college_scraper import PuneCollegeJsonLdScraper
from scrapers.sources.townscript_scraper import TownscriptScraper

SCRAPER_REGISTRY: dict[str, type[BaseScraper]] = {
    "devpost": DevpostScraper,
    "townscript": TownscriptScraper,
    "pune_college": PuneCollegeJsonLdScraper,
}


def list_sources() -> list[str]:
    return sorted(SCRAPER_REGISTRY.keys())


def get_scraper(name: str) -> BaseScraper:
    cls = SCRAPER_REGISTRY.get(name)
    if cls is None:
        raise ValueError(f"Unknown scraper source: {name}. Available: {', '.join(list_sources())}")
    return cls()
