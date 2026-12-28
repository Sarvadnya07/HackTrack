"""Genuine Alembic upgrade checks against the isolated loopback PostgreSQL test database."""

import asyncio
import os
from urllib.parse import urlparse

import asyncpg
import pytest
from alembic import command
from alembic.config import Config

from app.config import settings

TEST_DATABASE_URL = os.environ.get("HACKTRACK_TEST_DATABASE_URL")
if TEST_DATABASE_URL:
    parsed_test_url = urlparse(TEST_DATABASE_URL)
    if (
        parsed_test_url.hostname not in {"127.0.0.1", "localhost"}
        or parsed_test_url.port != 55432
        or parsed_test_url.path.lstrip("/") != "hacktrack_security_test"
    ):
        raise RuntimeError("Refusing a non-isolated PostgreSQL test URL")

pytestmark = pytest.mark.skipif(not TEST_DATABASE_URL, reason="isolated HACKTRACK_TEST_DATABASE_URL is not configured")


def plain_dsn():
    return TEST_DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://", 1)


def execute(sql):
    async def run():
        connection = await asyncpg.connect(plain_dsn())
        try:
            return await connection.fetch(sql)
        finally:
            await connection.close()

    return asyncio.run(run())


def reset_schema():
    execute("DROP SCHEMA public CASCADE")
    execute("CREATE SCHEMA public")


def alembic_config():
    config = Config("alembic.ini")
    return config


def test_fresh_upgrade_creates_event_schema_at_head(monkeypatch):
    monkeypatch.setattr(settings, "DATABASE_URL", TEST_DATABASE_URL)
    reset_schema()
    command.upgrade(alembic_config(), "head")
    tables = {row["tablename"] for row in execute(
        "SELECT tablename FROM pg_tables WHERE schemaname='public'"
    )}
    assert {
        "users",
        "events",
        "user_saved_events",
        "admin_audit_logs",
        "user_identities",
        "workos_linking_intents",
        "notifications",
        "notification_preferences",
        "job_runs",
        "analytics_events",
        "event_submissions",
        "alembic_version",
    } <= tables
    assert execute("SELECT version_num FROM alembic_version")[0]["version_num"] == "011_event_submissions"
    user_columns = {row["column_name"] for row in execute(
        "SELECT column_name FROM information_schema.columns WHERE table_name='users'"
    )}
    assert {"college", "city", "avatar_url", "bio", "github_url", "linkedin_url", "skills"} <= user_columns
    assert execute(
        "SELECT is_nullable FROM information_schema.columns WHERE table_name='users' AND column_name='hashed_password'"
    )[0]["is_nullable"] == "YES"
    columns = {row["column_name"] for row in execute(
        "SELECT column_name FROM information_schema.columns WHERE table_name='events'"
    )}
    assert {"lifecycle_status", "event_type", "required_skills", "difficulty", "timezone",
            "format", "venue", "address", "city", "published_at", "first_seen_at",
            "last_verified_at"} <= columns
    indexes = {row["indexname"] for row in execute("SELECT indexname FROM pg_indexes WHERE tablename='events'")}
    assert {"ix_events_lifecycle_status", "ix_events_start_date", "ix_events_city",
            "ix_events_published_at"} <= indexes
    command.downgrade(alembic_config(), "base")
    reset_schema()


def test_email_ci_unique_migration_blocks_duplicates_and_enforces_uniqueness(monkeypatch):
    monkeypatch.setattr(settings, "DATABASE_URL", TEST_DATABASE_URL)
    reset_schema()
    command.upgrade(alembic_config(), "006_event_coordinates")
    execute(
        "INSERT INTO users (id, name, email, hashed_password, role) VALUES "
        "('50000000-0000-0000-0000-000000000001', 'User One', 'Dup@Example.com', 'hash', 'user'),"
        "('50000000-0000-0000-0000-000000000002', 'User Two', 'dup@example.com', 'hash', 'user')"
    )
    with pytest.raises(RuntimeError, match="case-insensitive duplicates"):
        command.upgrade(alembic_config(), "007_users_email_ci_unique")
    assert execute("SELECT version_num FROM alembic_version")[0]["version_num"] == "006_event_coordinates"

    execute("DELETE FROM users WHERE id = '50000000-0000-0000-0000-000000000002'")
    command.upgrade(alembic_config(), "007_users_email_ci_unique")
    assert execute("SELECT version_num FROM alembic_version")[0]["version_num"] == "007_users_email_ci_unique"
    with pytest.raises(asyncpg.UniqueViolationError):
        execute(
            "INSERT INTO users (id, name, email, hashed_password, role) VALUES "
            "('50000000-0000-0000-0000-000000000003', 'User Three', 'dUp@example.com', 'hash', 'user')"
        )

    command.downgrade(alembic_config(), "006_event_coordinates")
    indexes = {row["indexname"] for row in execute("SELECT indexname FROM pg_indexes WHERE tablename='users'")}
    assert "uq_users_email_lower" not in indexes
    reset_schema()


def test_upgrade_preserves_seeded_users_and_preflight_rejects_unknown_roles(monkeypatch):
    monkeypatch.setattr(settings, "DATABASE_URL", TEST_DATABASE_URL)
    reset_schema()
    command.upgrade(alembic_config(), "001")
    execute(
        "INSERT INTO users (id, name, email, hashed_password, role) VALUES "
        "('00000000-0000-0000-0000-000000000001', 'Normal', 'normal@example.test', 'hash', 'user'),"
        "('00000000-0000-0000-0000-000000000002', 'Admin', 'admin@example.test', 'hash', 'admin')"
    )

    command.upgrade(alembic_config(), "head")
    rows = execute("SELECT email, role FROM users ORDER BY email")
    assert [(row["email"], row["role"]) for row in rows] == [
        ("admin@example.test", "admin"), ("normal@example.test", "user"),
    ]
    assert execute("SELECT count(*) AS count FROM admin_audit_logs")[0]["count"] == 0

    command.downgrade(alembic_config(), "base")
    reset_schema()


def test_role_constraint_migration_rejects_unknown_legacy_roles(monkeypatch):
    monkeypatch.setattr(settings, "DATABASE_URL", TEST_DATABASE_URL)
    reset_schema()
    command.upgrade(alembic_config(), "001")
    execute(
        "INSERT INTO users (id, name, email, hashed_password, role) VALUES "
        "('00000000-0000-0000-0000-000000000003', 'Legacy', 'legacy@example.test', 'hash', 'organizer')"
    )
    with pytest.raises(RuntimeError, match="unknown legacy role values"):
        command.upgrade(alembic_config(), "002_role_constraint")
    assert execute("SELECT role FROM users WHERE email = 'legacy@example.test'")[0]["role"] == "organizer"
    reset_schema()


def test_event_migration_preserves_legacy_records_and_round_trips(monkeypatch):
    monkeypatch.setattr(settings, "DATABASE_URL", TEST_DATABASE_URL)
    reset_schema()
    command.upgrade(alembic_config(), "001")
    execute(
        "INSERT INTO users (id, name, email, hashed_password, role) VALUES "
        "('10000000-0000-0000-0000-000000000001', 'Event Owner', 'events@example.test', 'hash', 'user')"
    )
    execute("""
        INSERT INTO events (id, title, description, category, start_date, end_date, location,
                            is_virtual, organizer, status, registration_url, source_url)
        VALUES
          ('20000000-0000-0000-0000-000000000001', 'Upcoming', 'desc 1', 'Hackathon', '2027-01-01', '2027-01-02', 'Hall 1, Pune', false, 'Org', 'upcoming', 'https://register.example/1', 'https://source.example/1'),
          ('20000000-0000-0000-0000-000000000002', 'Draft', 'desc 2', 'Workshop', NULL, NULL, NULL, true, NULL, 'draft', NULL, NULL),
          ('20000000-0000-0000-0000-000000000003', 'Unknown', 'desc 3', 'Meetup', NULL, NULL, 'Unparsed venue', false, NULL, 'legacy_custom', NULL, 'https://source.example/3'),
          ('20000000-0000-0000-0000-000000000004', 'Completed', 'desc 4', 'Competition', '2026-01-01', '2026-01-02', NULL, true, 'Org', 'completed', NULL, NULL)
          ,('20000000-0000-0000-0000-000000000005', 'Open', 'desc 5', 'Hackathon', NULL, NULL, NULL, true, NULL, 'open', NULL, NULL)
          ,('20000000-0000-0000-0000-000000000006', 'Closed', 'desc 6', 'Hackathon', NULL, NULL, NULL, true, NULL, 'closed', NULL, NULL)
          ,('20000000-0000-0000-0000-000000000007', 'Published', 'desc 7', 'Meetup', NULL, NULL, NULL, true, NULL, 'published', NULL, NULL)
          ,('20000000-0000-0000-0000-000000000008', 'Cancelled', 'desc 8', 'Workshop', NULL, NULL, NULL, true, NULL, 'cancelled', NULL, NULL)
    """)
    execute("""
        INSERT INTO user_saved_events (id, user_id, event_id, status)
        VALUES ('30000000-0000-0000-0000-000000000001',
                '10000000-0000-0000-0000-000000000001',
                '20000000-0000-0000-0000-000000000001', 'saved')
    """)

    command.upgrade(alembic_config(), "head")
    converted = execute("SELECT id, title, status, lifecycle_status, location, city, start_date, end_date FROM events ORDER BY id")
    assert [(row["title"], row["status"], row["lifecycle_status"]) for row in converted] == [
        ("Upcoming", "upcoming", "published"),
        ("Draft", "draft", "draft"),
        ("Unknown", "legacy_custom", "draft"),
        ("Completed", "completed", "completed"),
        ("Open", "open", "published"),
        ("Closed", "closed", "published"),
        ("Published", "published", "published"),
        ("Cancelled", "cancelled", "cancelled"),
    ]
    assert converted[0]["location"] == "Hall 1, Pune" and converted[0]["city"] is None
    assert converted[2]["location"] == "Unparsed venue" and converted[2]["city"] is None
    assert converted[0]["start_date"].isoformat() == "2027-01-01"
    assert execute("SELECT count(*) AS count FROM user_saved_events")[0]["count"] == 1
    assert execute("SELECT count(*) AS count FROM users WHERE email='events@example.test'")[0]["count"] == 1
    with pytest.raises(asyncpg.ForeignKeyViolationError):
        execute("""
            INSERT INTO user_saved_events (id, user_id, event_id, status)
            VALUES ('30000000-0000-0000-0000-000000000002',
                    '10000000-0000-0000-0000-000000000001',
                    '29999999-0000-0000-0000-000000000099', 'saved')
        """)
    with pytest.raises(asyncpg.UniqueViolationError):
        execute("""
            INSERT INTO user_saved_events (id, user_id, event_id, status)
            VALUES ('30000000-0000-0000-0000-000000000003',
                    '10000000-0000-0000-0000-000000000001',
                    '20000000-0000-0000-0000-000000000001', 'interested')
        """)

    constraints = {row["conname"] for row in execute("SELECT conname FROM pg_constraint WHERE conrelid='events'::regclass")}
    assert {"ck_events_status_valid", "ck_events_date_order", "ck_events_participants_nonnegative",
            "ck_events_difficulty_valid", "ck_events_format_valid"} <= constraints
    indexes = {row["indexname"] for row in execute("SELECT indexname FROM pg_indexes WHERE tablename='events'")}
    assert {"ix_events_lifecycle_status", "ix_events_start_date", "ix_events_registration_deadline",
            "ix_events_city", "ix_events_published_at"} <= indexes
    assert execute("SELECT version_num FROM alembic_version")[0]["version_num"] == "011_event_submissions"

    command.downgrade(alembic_config(), "003_admin_audit")
    old_rows = execute("SELECT title, status, location, start_date, end_date FROM events ORDER BY id")
    assert [(row["title"], row["status"], row["location"]) for row in old_rows] == [
        ("Upcoming", "upcoming", "Hall 1, Pune"),
        ("Draft", "draft", None),
        ("Unknown", "legacy_custom", "Unparsed venue"),
        ("Completed", "completed", None),
        ("Open", "open", None),
        ("Closed", "closed", None),
        ("Published", "published", None),
        ("Cancelled", "cancelled", None),
    ]
    columns = {row["column_name"] for row in execute("SELECT column_name FROM information_schema.columns WHERE table_name='events'")}
    assert "lifecycle_status" not in columns and "city" not in columns
    assert execute("SELECT count(*) AS count FROM user_saved_events")[0]["count"] == 1
    assert execute("SELECT version_num FROM alembic_version")[0]["version_num"] == "003_admin_audit"

    command.upgrade(alembic_config(), "head")
    round_trip = execute("SELECT status, lifecycle_status, location, city FROM events ORDER BY id")
    assert [(row["status"], row["lifecycle_status"], row["location"], row["city"]) for row in round_trip] == [
        ("upcoming", "published", "Hall 1, Pune", None),
        ("draft", "draft", None, None),
        ("legacy_custom", "draft", "Unparsed venue", None),
        ("completed", "completed", None, None),
        ("open", "published", None, None),
        ("closed", "published", None, None),
        ("published", "published", None, None),
        ("cancelled", "cancelled", None, None),
    ]
    assert execute("SELECT version_num FROM alembic_version")[0]["version_num"] == "011_event_submissions"
    command.downgrade(alembic_config(), "base")
    reset_schema()


def test_profile_migration_preserves_existing_users_events_and_round_trips(monkeypatch):
    monkeypatch.setattr(settings, "DATABASE_URL", TEST_DATABASE_URL)
    reset_schema()
    command.upgrade(alembic_config(), "001")
    execute(
        "INSERT INTO users (id, name, email, hashed_password, college, bio, skills, role) VALUES "
        "('40000000-0000-0000-0000-000000000001', 'Legacy Profile', 'legacy-profile@example.test', "
        "'hash', 'Legacy College', 'Legacy bio', ARRAY['Python','Docker'], 'user')"
    )
    execute(
        "INSERT INTO events (id, title, category, status) VALUES "
        "('40000000-0000-0000-0000-000000000002', 'Legacy Event', 'Hackathon', 'published')"
    )
    command.upgrade(alembic_config(), "004_event_foundation")
    command.upgrade(alembic_config(), "head")

    assert execute("SELECT version_num FROM alembic_version")[0]["version_num"] == "011_event_submissions"
    user = execute(
        "SELECT name, email, role, college, bio, skills, city, github_url, linkedin_url FROM users "
        "WHERE email='legacy-profile@example.test'"
    )[0]
    assert user["name"] == "Legacy Profile"
    assert user["role"] == "user"
    assert user["college"] == "Legacy College"
    assert user["bio"] == "Legacy bio"
    assert user["skills"] == ["Python", "Docker"]
    assert user["city"] is None and user["github_url"] is None and user["linkedin_url"] is None
    event_row = execute(
        "SELECT title, status, lifecycle_status FROM events WHERE id='40000000-0000-0000-0000-000000000002'"
    )[0]
    assert (event_row["title"], event_row["status"], event_row["lifecycle_status"]) == (
        "Legacy Event", "published", "published"
    )

    command.downgrade(alembic_config(), "004_event_foundation")
    columns = {row["column_name"] for row in execute(
        "SELECT column_name FROM information_schema.columns WHERE table_name='users'"
    )}
    assert "city" not in columns and "github_url" not in columns and "linkedin_url" not in columns
    assert execute(
        "SELECT name, college, bio, skills FROM users WHERE email='legacy-profile@example.test'"
    )[0]["skills"] == ["Python", "Docker"]
    assert execute("SELECT count(*) AS count FROM events")[0]["count"] == 1
    assert execute("SELECT version_num FROM alembic_version")[0]["version_num"] == "004_event_foundation"

    command.upgrade(alembic_config(), "head")
    assert execute("SELECT version_num FROM alembic_version")[0]["version_num"] == "011_event_submissions"
    restored = execute(
        "SELECT city, github_url, linkedin_url FROM users WHERE email='legacy-profile@example.test'"
    )[0]
    assert restored["city"] is None and restored["github_url"] is None and restored["linkedin_url"] is None
    command.downgrade(alembic_config(), "base")
    reset_schema()
