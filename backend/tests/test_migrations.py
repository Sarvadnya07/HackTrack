from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory

BACKEND_DIR = Path(__file__).resolve().parents[1]
VERSIONS_DIR = BACKEND_DIR / "alembic" / "versions"


def test_single_linear_migration_head_from_initial_revision():
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    script = ScriptDirectory.from_config(config)
    assert script.get_heads() == ["011_event_submissions"]
    revisions = list(script.walk_revisions())
    assert [revision.revision for revision in reversed(revisions)] == [
        "001", "002_role_constraint", "003_admin_audit", "004_event_foundation",
        "005_user_profile_fields", "006_event_coordinates", "007_users_email_ci_unique",
        "008_add_user_identities",
        "009_workos_auth_integration",
        "009_notifications",
        "010_operational_foundation",
        "011_event_submissions",
    ]
    assert script.get_revision("001").down_revision is None
    assert script.get_revision("002_role_constraint").down_revision == "001"
    assert script.get_revision("003_admin_audit").down_revision == "002_role_constraint"
    assert script.get_revision("004_event_foundation").down_revision == "003_admin_audit"
    assert script.get_revision("005_user_profile_fields").down_revision == "004_event_foundation"
    assert script.get_revision("006_event_coordinates").down_revision == "005_user_profile_fields"
    assert script.get_revision("007_users_email_ci_unique").down_revision == "006_event_coordinates"
    assert script.get_revision("008_add_user_identities").down_revision == "007_users_email_ci_unique"
    assert script.get_revision("009_workos_auth_integration").down_revision == "008_add_user_identities"
    assert script.get_revision("009_notifications").down_revision == "009_workos_auth_integration"
    assert script.get_revision("010_operational_foundation").down_revision == "009_notifications"
    assert script.get_revision("011_event_submissions").down_revision == "010_operational_foundation"


def test_role_migration_has_preflight_and_preserves_unknown_values():
    path = VERSIONS_DIR / "002_add_user_role_constraint.py"
    source = path.read_text(encoding="utf-8")
    assert "SELECT role, COUNT(*) AS count FROM users GROUP BY role" in source
    assert "if unknown:" in source
    assert "raise RuntimeError" in source
    assert "op.alter_column" not in source
    assert "op.drop_table" not in source
    assert "UPDATE users" not in source
