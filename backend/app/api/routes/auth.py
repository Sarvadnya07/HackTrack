"""Authentication endpoints using HttpOnly JWT cookies and shared Redis revocation."""

import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import bcrypt
from fastapi import APIRouter, HTTPException, Request, Response, status
import jwt
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.api.middleware.csrf import new_csrf_token
from app.config import settings
from app.dependencies import DbDep, LegacySessionDep, UserIdDep
from app.logging_config import log_dependency_failure
from app.models.user import User
from app.schemas.user import AuthResponse, LoginRequest, RegisterRequest, UserRead

router = APIRouter(prefix="/auth", tags=["auth"])


def _unavailable() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Authentication temporarily unavailable",
        headers={"Retry-After": "5"},
    )


def hash_password(password: str) -> str:
    encoded = password.encode("utf-8")
    if len(encoded) > 72:
        raise ValueError("Password exceeds bcrypt's supported UTF-8 byte length")
    return bcrypt.hashpw(encoded, bcrypt.gensalt()).decode("ascii")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        encoded = plain.encode("utf-8")
        if len(encoded) > 72:
            return False
        return bcrypt.checkpw(encoded, hashed.encode("ascii"))
    except (ValueError, TypeError, UnicodeEncodeError):
        return False


def _password_value(body: RegisterRequest | LoginRequest) -> str:
    password = body.password.get_secret_value()
    if len(password) < 8 or len(password.encode("utf-8")) > 72:
        raise HTTPException(status_code=422, detail="Password must be at least 8 characters and at most 72 UTF-8 bytes")
    return password


def create_access_token(user_id: str) -> tuple[str, str, datetime]:
    issued_at = datetime.now(timezone.utc)
    expires = issued_at + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    token_id = secrets.token_urlsafe(24)
    payload = {"sub": user_id, "jti": token_id, "exp": expires, "iat": issued_at}
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.ALGORITHM), token_id, expires


def _set_session_cookies(response: Response, token: str, expires: datetime, csrf_token: str) -> None:
    max_age = max(1, int((expires - datetime.now(timezone.utc)).total_seconds()))
    response.set_cookie(
        settings.AUTH_COOKIE_NAME, token, max_age=max_age, expires=max_age,
        httponly=True, secure=settings.is_production, samesite="lax", path="/",
    )
    response.set_cookie(
        settings.CSRF_COOKIE_NAME, csrf_token, max_age=max_age, expires=max_age,
        httponly=False, secure=settings.is_production, samesite="lax", path="/",
    )


def _clear_session_cookies(response: Response) -> None:
    for name in (settings.AUTH_COOKIE_NAME, settings.CSRF_COOKIE_NAME):
        response.delete_cookie(name, path="/", secure=settings.is_production, httponly=(name == settings.AUTH_COOKIE_NAME), samesite="lax")


def _prepare_session(user: User) -> tuple[AuthResponse, str, datetime, str]:
    """Build every fallible session value before the database commit."""
    token, _, expires = create_access_token(str(user.id))
    csrf_token = new_csrf_token()
    payload = AuthResponse(user=UserRead.model_validate(user), csrf_token=csrf_token)
    return payload, token, expires, csrf_token


def _finish_session(response: Response, prepared: tuple[AuthResponse, str, datetime, str]) -> AuthResponse:
    payload, token, expires, csrf_token = prepared
    _set_session_cookies(response, token, expires, csrf_token)
    return payload


async def _auth_response(user: User, response: Response) -> AuthResponse:
    return _finish_session(response, _prepare_session(user))


async def _find_user_by_email(db: DbDep, email: str) -> User | None:
    result = await db.execute(select(User).where(func.lower(User.email) == email).limit(1))
    return result.scalar_one_or_none()


@router.get("/csrf")
async def csrf_token(request: Request, response: Response) -> dict[str, str]:
    token = request.cookies.get(settings.CSRF_COOKIE_NAME) or new_csrf_token()
    response.headers["Cache-Control"] = "no-store"
    response.set_cookie(
        settings.CSRF_COOKIE_NAME, token, max_age=3600, httponly=False,
        secure=settings.is_production, samesite="lax", path="/",
    )
    return {"csrf_token": token}


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(body: RegisterRequest, response: Response, db: DbDep) -> AuthResponse:
    password = _password_value(body)
    try:
        existing = await _find_user_by_email(db, body.email)
    except Exception as error:  # noqa: BLE001 - dependency boundary
        try:
            await db.rollback()
        except Exception:  # noqa: BLE001 - preserve the original dependency failure
            pass
        log_dependency_failure("auth.register.lookup", "postgresql", error, route="/auth/register", method="POST")
        raise _unavailable() from None
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = User(
        id=uuid4(),
        name=body.name,
        email=body.email,
        hashed_password=hash_password(password),
        skills=[],
        role="user",
    )
    db.add(user)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists.") from None
    except Exception as error:  # noqa: BLE001 - dependency boundary
        try:
            await db.rollback()
        except Exception:  # noqa: BLE001 - preserve the original dependency failure
            pass
        log_dependency_failure("auth.register.flush", "postgresql", error, route="/auth/register", method="POST")
        raise _unavailable() from None

    try:
        # Every fallible session value is built before the commit.
        prepared = _prepare_session(user)
    except BaseException:
        await db.rollback()
        raise

    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists.") from None
    except Exception as error:  # noqa: BLE001 - dependency boundary
        try:
            await db.rollback()
        except Exception:  # noqa: BLE001 - preserve the original dependency failure
            pass
        log_dependency_failure("auth.register.commit", "postgresql", error, route="/auth/register", method="POST")
        raise _unavailable() from None

    # No database, Redis or other dependency call is allowed after this point.
    return _finish_session(response, prepared)


@router.post("/login", response_model=AuthResponse)
async def login(body: LoginRequest, response: Response, db: DbDep) -> AuthResponse:
    password = _password_value(body)
    try:
        user = await _find_user_by_email(db, body.email)
    except Exception as error:  # noqa: BLE001 - dependency boundary
        log_dependency_failure("auth.login.lookup", "postgresql", error, route="/auth/login", method="POST")
        raise _unavailable() from None
    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated.")
    return await _auth_response(user, response)


@router.get("/session", response_model=AuthResponse)
async def session(user_id: UserIdDep, request: Request, response: Response, db: DbDep) -> AuthResponse:
    try:
        user_uuid = UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=401, detail="Authentication required") from None
    try:
        result = await db.execute(select(User).where(User.id == user_uuid))
        user = result.scalar_one_or_none()
    except Exception as error:  # noqa: BLE001 - dependency boundary
        log_dependency_failure("auth.session.lookup", "postgresql", error, route="/auth/session", method="GET")
        raise _unavailable() from None
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Authentication required")
    csrf_token = request.cookies.get(settings.CSRF_COOKIE_NAME) or new_csrf_token()
    response.headers["Cache-Control"] = "no-store"
    if not request.cookies.get(settings.CSRF_COOKIE_NAME):
        response.set_cookie(
            settings.CSRF_COOKIE_NAME, csrf_token, max_age=3600, httponly=False,
            secure=settings.is_production, samesite="lax", path="/",
        )
    return AuthResponse(user=UserRead.model_validate(user), csrf_token=csrf_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(request: Request, response: Response, session: LegacySessionDep) -> Response:
    expires_in = max(1, int(session.exp - datetime.now(timezone.utc).timestamp()))
    auth_state = getattr(request.app.state, "auth_state", None)
    try:
        if auth_state is None:
            raise RuntimeError("Auth state backend is not initialized")
        await auth_state.revoke_session(session.token_id, expires_in)
    except Exception as error:  # noqa: BLE001 - dependency boundary
        log_dependency_failure("auth.logout.revoke", "auth_state", error, route="/auth/logout", method="POST")
        raise _unavailable() from None
    _clear_session_cookies(response)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response
