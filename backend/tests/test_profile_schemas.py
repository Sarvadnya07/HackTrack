import pytest
from pydantic import ValidationError

from app.schemas.user import UserRead, UserUpdate
from app.services.profile_service import apply_profile_updates


def validation_error_fields(payload) -> set[str]:
    with pytest.raises(ValidationError) as error:
        UserUpdate(**payload)
    return {str(part) for item in error.value.errors() for part in item["loc"]}


def test_valid_profile_update_normalizes_values_and_keeps_nulls():
    body = UserUpdate(
        name="  Ada   Lovelace ",
        college="  ""  ",
        bio="\nLine one\nLine two  \n",
        city="  Pune   City ",
        skills=[" Python ", "python", "Fast  API", "FAST API"],
        avatar_url=" https://example.com/avatar.png ",
        github_url="https://github.com/ada",
        linkedin_url="http://linkedin.example/ada",
    )
    assert body.name == "Ada Lovelace"
    assert body.college is None
    assert body.bio == "Line one\nLine two"
    assert body.city == "Pune City"
    assert body.skills == ["Python", "Fast API"]
    assert body.avatar_url == "https://example.com/avatar.png"
    assert body.github_url == "https://github.com/ada"
    assert body.linkedin_url == "http://linkedin.example/ada"

    cleared = UserUpdate(bio=None, college="", city="   ", avatar_url=None, github_url="", linkedin_url=None, skills=None)
    assert cleared.bio is None
    assert cleared.college is None
    assert cleared.city is None
    assert cleared.avatar_url is None
    assert cleared.github_url is None
    assert cleared.linkedin_url is None
    assert cleared.skills == []


def test_only_provided_fields_are_included_in_partial_update():
    assert UserUpdate().model_dump(exclude_unset=True) == {}
    assert UserUpdate(bio=None).model_dump(exclude_unset=True) == {"bio": None}
    assert UserUpdate(skills=None).model_dump(exclude_unset=True) == {"skills": []}
    assert UserUpdate(city="Pune").model_dump(exclude_unset=True) == {"city": "Pune"}


@pytest.mark.parametrize("payload", [
    {"role": "admin"},
    {"is_active": False},
    {"is_verified": True},
    {"email": "new@example.com"},
    {"id": "00000000-0000-0000-0000-000000000001"},
    {"user_id": "00000000-0000-0000-0000-000000000001"},
    {"hashed_password": "x"},
    {"password": "new-password"},
    {"talent_percentile": 99.0},
    {"resume_score": 100},
    {"permissions": ["admin"]},
    {"created_at": "2026-01-01T00:00:00Z"},
    {"updated_at": "2026-01-01T00:00:00Z"},
    {"unknown_field": "value"},
    {"name": "Valid Name", "role": "admin"},
])
def test_unknown_and_privileged_fields_are_rejected(payload):
    fields = validation_error_fields(payload)
    assert set(payload) & fields


@pytest.mark.parametrize("name", [None, "", "   ", "A", " A ", "x" * 101, 123, ["Ada"]])
def test_invalid_name_values_are_rejected(name):
    assert "name" in validation_error_fields({"name": name})


@pytest.mark.parametrize("field,value", [
    ("college", "x" * 256),
    ("bio", "x" * 2001),
    ("city", "x" * 121),
    ("college", 123),
    ("bio", ["text"]),
    ("city", True),
])
def test_optional_text_limits_and_types_are_validated(field, value):
    assert field in validation_error_fields({field: value})


@pytest.mark.parametrize("field", ["avatar_url", "github_url", "linkedin_url"])
@pytest.mark.parametrize("value", [
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "ftp://example.com/file",
    "file:///etc/passwd",
    "//example.com/path",
    "https://",
    "https://exa mple.com",
    "https://user:pass@example.com",
    "x" * 2049,
    123,
])
def test_dangerous_or_invalid_profile_urls_are_rejected(field, value):
    assert field in validation_error_fields({field: value})


@pytest.mark.parametrize("value", [
    ["x"] * 51,
    ["x" * 51],
    ["Python", ""],
    ["Python", "   "],
    ["Python", 123],
    "Python",
    {"Python": True},
])
def test_invalid_skills_are_rejected(value):
    assert "skills" in validation_error_fields({"skills": value})


class StubUser:
    def __init__(self):
        self.name = "Old Name"
        self.college = "Old College"
        self.bio = "Old bio"
        self.skills = ["Python"]
        self.avatar_url = None
        self.city = "Pune"
        self.github_url = None
        self.linkedin_url = None
        self.role = "user"
        self.is_active = True


def test_apply_profile_updates_detects_changes_and_no_ops():
    user = StubUser()
    assert apply_profile_updates(user, {}) is False
    assert apply_profile_updates(user, {"name": "Old Name", "skills": ["Python"], "bio": "Old bio"}) is False
    assert user.name == "Old Name"

    assert apply_profile_updates(user, {"name": "New Name", "bio": None, "skills": ["Rust"]}) is True
    assert user.name == "New Name"
    assert user.bio is None
    assert user.skills == ["Rust"]
    assert user.college == "Old College"
    assert user.role == "user"

    assert apply_profile_updates(user, {"bio": None}) is False

    with pytest.raises(ValueError):
        apply_profile_updates(user, {"role": "admin"})
    assert user.role == "user"


def test_user_read_exposes_profile_fields_without_private_columns():
    assert "hashed_password" not in UserRead.model_fields
    assert {"id", "name", "email", "college", "city", "avatar_url", "bio", "github_url",
            "linkedin_url", "skills", "role", "is_active", "is_verified", "created_at"} <= set(UserRead.model_fields)
