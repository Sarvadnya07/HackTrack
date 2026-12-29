"""Administrator-only API endpoints."""

import sys
import uuid
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel
from sqlalchemy import func, select

from app.core.exceptions import auth_unavailable, is_database_unavailable
from app.core.permissions import PERMISSION_ADMIN_USERS_READ, require_permission
from app.dependencies import DbDep
from app.logging_config import log_dependency_failure
from app.models.admin_audit import AdminAuditLog
from app.models.user import User
from app.schemas.user import AdminUserList, AdminUserRead
from app.workers.job_runner import run_job
from app.workers.jobs import JOB_REGISTRY

router = APIRouter(prefix="/admin", tags=["admin"])

_REPO_ROOT = Path(__file__).resolve().parents[4]
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))


class AuditLogRead(BaseModel):
    id: uuid.UUID
    actor_label: str | None
    action: str
    target_type: str
    target_id: uuid.UUID | None
    created_at: datetime


class AuditLogList(BaseModel):
    data: list[AuditLogRead]
    total: int


class SourceCatalogItem(BaseModel):
    name: str
    label: str
    source_type: str
    policy_status: str
    enabled_by_default: bool
    freshness_sla_hours: int
    region: str
    access_notes: str


@router.get("/users", response_model=AdminUserList)
async def list_users(
    db: DbDep,
    _admin: User = Depends(require_permission(PERMISSION_ADMIN_USERS_READ)),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
) -> AdminUserList:
    offset = (page - 1) * limit
    try:
        total = (await db.execute(select(func.count()).select_from(User))).scalar_one()
        result = await db.execute(
            select(User).order_by(User.created_at.desc(), User.id).offset(offset).limit(limit)
        )
        users = result.scalars().all()
    except Exception as error:
        if is_database_unavailable(error):
            if hasattr(db, "rollback"):
                try:
                    await db.rollback()
                except Exception:  # noqa: BLE001 - preserve original dependency failure
                    pass
            log_dependency_failure("admin.users.list", "postgresql", error, route="/admin/users", method="GET")
            raise auth_unavailable() from None
        raise
    return AdminUserList(
        data=[AdminUserRead.model_validate(user) for user in users],
        total=total,
        page=page,
        limit=limit,
        has_next=(offset + limit) < total,
    )


@router.get("/audit-logs", response_model=AuditLogList)
async def list_audit_logs(
    response: Response,
    db: DbDep,
    _admin: User = Depends(require_permission(PERMISSION_ADMIN_USERS_READ)),
    limit: int = Query(50, ge=1, le=200),
) -> AuditLogList:
    response.headers["Cache-Control"] = "no-store"
    try:
        total = (await db.execute(select(func.count()).select_from(AdminAuditLog))).scalar_one()
        rows = (
            await db.execute(
                select(AdminAuditLog).order_by(AdminAuditLog.created_at.desc()).limit(limit)
            )
        ).scalars().all()
    except Exception as error:
        if is_database_unavailable(error):
            if hasattr(db, "rollback"):
                try:
                    await db.rollback()
                except Exception:  # noqa: BLE001
                    pass
            log_dependency_failure("admin.audit_logs.list", "postgresql", error, route="/admin/audit-logs", method="GET")
            raise auth_unavailable() from None
        raise
    return AuditLogList(
        data=[
            AuditLogRead(
                id=r.id,
                actor_label=r.actor_label,
                action=r.action,
                target_type=r.target_type,
                target_id=r.target_id,
                created_at=r.created_at,
            )
            for r in rows
        ],
        total=total,
    )


@router.get("/sources", response_model=list[SourceCatalogItem])
async def list_registered_sources(
    response: Response,
    _admin: User = Depends(require_permission(PERMISSION_ADMIN_USERS_READ)),
) -> list[SourceCatalogItem]:
    from scrapers.registry import list_source_catalog

    response.headers["Cache-Control"] = "no-store"
    return [
        SourceCatalogItem(
            name=m.name,
            label=m.label,
            source_type=m.source_type,
            policy_status=m.policy_status,
            enabled_by_default=m.enabled_by_default,
            freshness_sla_hours=m.freshness_sla_hours,
            region=m.region,
            access_notes=m.access_notes,
        )
        for m in list_source_catalog()
    ]


class AdminJobRunResult(BaseModel):
    id: uuid.UUID
    job_name: str
    status: str
    attempts: int
    duration_ms: int | None
    summary: dict | None
    error: str | None


@router.get("/jobs", response_model=list[str])
async def list_registered_jobs(
    response: Response,
    _admin: User = Depends(require_permission(PERMISSION_ADMIN_USERS_READ)),
) -> list[str]:
    response.headers["Cache-Control"] = "no-store"
    return sorted(JOB_REGISTRY.keys())


@router.post("/jobs/{job_name}/run", response_model=AdminJobRunResult)
async def trigger_registered_job(
    job_name: str,
    response: Response,
    db: DbDep,
    admin: User = Depends(require_permission(PERMISSION_ADMIN_USERS_READ)),
) -> AdminJobRunResult:
    response.headers["Cache-Control"] = "no-store"
    fn = JOB_REGISTRY.get(job_name)
    if fn is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown background job: {job_name}",
        )
    run = await run_job(db, job_name, fn, max_retries=0)
    if run.error == "skipped_concurrent_lock":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Background job '{job_name}' is already running on another worker",
        )
    try:
        db.add(
            AdminAuditLog(
                actor_id=admin.id,
                actor_label=admin.email,
                action=f"job.run_manual:{job_name}",
                target_type="job_run",
                target_id=run.id,
            )
        )
        await db.commit()
    except Exception as error:  # noqa: BLE001 - preserve job run result if audit write fails
        if hasattr(db, "rollback"):
            try:
                await db.rollback()
            except Exception:  # noqa: BLE001
                pass
        log_dependency_failure(
            "admin.jobs.audit",
            "postgresql",
            error,
            route=f"/admin/jobs/{job_name}/run",
            method="POST",
        )
    return AdminJobRunResult(
        id=run.id,
        job_name=run.job_name,
        status=run.status,
        attempts=run.attempts,
        duration_ms=run.duration_ms,
        summary=run.summary,
        error=run.error,
    )
