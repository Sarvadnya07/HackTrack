"""Pune area, pincode, college ecosystem, and Maharashtra city normalization.

Only well-known static mappings are applied; coordinates are never fabricated.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

PUNE_AREAS: dict[str, tuple[str, str | None]] = {
    "hinjewadi": ("Hinjewadi", "411057"),
    "hinjawadi": ("Hinjewadi", "411057"),
    "kothrud": ("Kothrud", "411038"),
    "shivajinagar": ("Shivajinagar", "411005"),
    "viman nagar": ("Viman Nagar", "411014"),
    "baner": ("Baner", "411045"),
    "aundh": ("Aundh", "411007"),
    "magarpatta": ("Magarpatta", "411028"),
    "kharadi": ("Kharadi", "411014"),
    "deccan": ("Deccan Gymkhana", "411004"),
    "camp": ("Camp", "411001"),
    "swargate": ("Swargate", "411042"),
    "wakad": ("Wakad", "411057"),
    "hadapsar": ("Hadapsar", "411028"),
    "pimpri": ("Pimpri", "411018"),
    "chinchwad": ("Chinchwad", "411019"),
    "bavdhan": ("Bavdhan", "411021"),
    "yerawada": ("Yerawada", "411006"),
    "katraj": ("Katraj", "411046"),
    "dhankawadi": ("Dhankawadi", "411043"),
    "senapati bapat road": ("SB Road", "411016"),
    "sb road": ("SB Road", "411016"),
    "bibwewadi": ("Bibwewadi", "411037"),
    "karve nagar": ("Karve Nagar", "411052"),
    "akurdi": ("Akurdi", "411044"),
    "ganeshkhind": ("Ganeshkhind", "411007"),
    "lavale": ("Lavale", "412115"),
    "kondhwa": ("Kondhwa", "411048"),
}

PUNE_COLLEGES: dict[str, tuple[str, str, str]] = {
    "coep": ("COEP Technological University", "Shivajinagar", "411005"),
    "pict": ("Pune Institute of Computer Technology", "Dhankawadi", "411043"),
    "vit pune": ("Vishwakarma Institute of Technology", "Bibwewadi", "411037"),
    "vit bibwewadi": ("Vishwakarma Institute of Technology", "Bibwewadi", "411037"),
    "mit-wpu": ("MIT World Peace University", "Kothrud", "411038"),
    "mit wpu": ("MIT World Peace University", "Kothrud", "411038"),
    "sppu": ("Savitribai Phule Pune University", "Ganeshkhind", "411007"),
    "cummins": ("Cummins College of Engineering", "Karve Nagar", "411052"),
    "viit": ("Vishwakarma Institute of Information Technology", "Kondhwa", "411048"),
    "pccoe": ("Pimpri Chinchwad College of Engineering", "Akurdi", "411044"),
    "symphony": ("Symbiosis Institute of Technology", "Lavale", "412115"),
    "sit pune": ("Symbiosis Institute of Technology", "Lavale", "412115"),
    "iiit pune": ("Indian Institute of Information Technology Pune", "Kondhwa", "411048"),
    "fergusson college": ("Fergusson College", "Shivajinagar", "411004"),
    "sinhgad college": ("Sinhgad College of Engineering", "Vadgaon Budruk", "411041"),
}

MAHARASHTRA_CITIES: dict[str, str] = {
    "mumbai": "Mumbai",
    "navi mumbai": "Navi Mumbai",
    "thane": "Thane",
    "nashik": "Nashik",
    "nagpur": "Nagpur",
    "kolhapur": "Kolhapur",
    "chhatrapati sambhajinagar": "Chhatrapati Sambhajinagar",
    "aurangabad": "Chhatrapati Sambhajinagar",
    "solapur": "Solapur",
    "satara": "Satara",
    "amravati": "Amravati",
}

_PINCODE_RE = re.compile(r"\b(41[0-2]\d{3})\b")


@dataclass(frozen=True)
class NormalizedLocation:
    venue: str | None = None
    area: str | None = None
    city: str | None = None
    state: str | None = None
    country: str | None = None
    pincode: str | None = None
    college_name: str | None = None
    event_format: str = "online"


def normalize_location(
    *,
    location: str | None = None,
    venue: str | None = None,
    city: str | None = None,
    state: str | None = None,
    country: str | None = None,
    pincode: str | None = None,
    event_format: str | None = None,
) -> NormalizedLocation:
    """Normalize location metadata and enrich verified Pune/Maharashtra entries."""
    combined = " ".join(part for part in (location, venue, city, state, country) if part).lower()

    fmt = (event_format or "").strip().lower()
    if fmt not in {"online", "offline", "hybrid"}:
        if "hybrid" in combined:
            fmt = "hybrid"
        elif any(tok in combined for tok in ("online", "virtual", "remote")):
            fmt = "online"
        elif combined.strip():
            fmt = "offline"
        else:
            fmt = "online"

    detected_city = city.strip() if city and city.strip() else None
    detected_state = state.strip() if state and state.strip() else None
    detected_country = country.strip() if country and country.strip() else None
    detected_area: str | None = None
    detected_college: str | None = None
    detected_pin = pincode.strip() if pincode and pincode.strip() else None

    if not detected_pin:
        pin_match = _PINCODE_RE.search(combined)
        if pin_match:
            detected_pin = pin_match.group(1)

    for key, (college_name, area_name, college_pin) in PUNE_COLLEGES.items():
        if re.search(rf"\b{re.escape(key)}\b", combined):
            detected_college = college_name
            detected_area = detected_area or area_name
            detected_pin = detected_pin or college_pin
            detected_city = detected_city or "Pune"
            detected_state = detected_state or "Maharashtra"
            detected_country = detected_country or "India"
            break

    for key, (area_name, area_pin) in PUNE_AREAS.items():
        if re.search(rf"\b{re.escape(key)}\b", combined):
            detected_area = detected_area or area_name
            detected_pin = detected_pin or area_pin
            detected_city = detected_city or "Pune"
            detected_state = detected_state or "Maharashtra"
            detected_country = detected_country or "India"
            break

    if detected_city is None and "pune" in combined:
        detected_city = "Pune"
    if detected_city and detected_city.lower() == "pune":
        detected_city = "Pune"
        detected_state = detected_state or "Maharashtra"
        detected_country = detected_country or "India"

    if detected_city is None:
        # Check longer city names first (e.g., "navi mumbai" before "mumbai").
        for key in sorted(MAHARASHTRA_CITIES, key=len, reverse=True):
            if re.search(rf"\b{re.escape(key)}\b", combined):
                detected_city = MAHARASHTRA_CITIES[key]
                detected_state = detected_state or "Maharashtra"
                detected_country = detected_country or "India"
                break
    elif detected_city.lower() in MAHARASHTRA_CITIES:
        detected_city = MAHARASHTRA_CITIES[detected_city.lower()]
        detected_state = detected_state or "Maharashtra"
        detected_country = detected_country or "India"

    return NormalizedLocation(
        venue=(venue or location or None),
        area=detected_area,
        city=detected_city,
        state=detected_state,
        country=detected_country,
        pincode=detected_pin,
        college_name=detected_college,
        event_format=fmt,
    )
