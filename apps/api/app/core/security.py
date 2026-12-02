from __future__ import annotations

import hashlib
import hmac
import secrets
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.core.config import Settings, get_settings
from app.core.exceptions import UnauthorizedError

# OWASP-aligned Argon2id parameters
_password_hasher = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=4,
    hash_len=32,
    salt_len=16,
    type=Type.ID,
)

# Precomputed dummy hash used to equalize login response timing when email is not found
_DUMMY_PASSWORD_HASH: str = _password_hasher.hash("LifeOS-Dummy-Timing-Equalizer!9")


@dataclass(frozen=True)
class AccessTokenClaims:
    user_id: uuid.UUID
    session_id: uuid.UUID
    jti: str
    issued_at: datetime
    expires_at: datetime


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against an Argon2id hash."""
    try:
        return bool(_password_hasher.verify(password_hash, plain_password))
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def verify_dummy_password(plain_password: str) -> None:
    """Run Argon2id verification against a dummy hash to mitigate user enumeration timing."""
    verify_password(plain_password, _DUMMY_PASSWORD_HASH)


def password_needs_rehash(password_hash: str) -> bool:
    """Check whether a stored Argon2id hash should be upgraded to current cost parameters."""
    try:
        return bool(_password_hasher.check_needs_rehash(password_hash))
    except InvalidHashError:
        return True


def generate_refresh_token() -> str:
    """Generate a high-entropy opaque refresh token."""
    return secrets.token_urlsafe(48)


def hash_refresh_token(raw_token: str) -> str:
    """Compute a deterministic SHA-256 hex digest for storing refresh tokens safely."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_csrf_token() -> str:
    """Generate a cryptographically random CSRF double-submit token."""
    return secrets.token_urlsafe(32)


def constant_time_equals(first: str, second: str) -> bool:
    """Timing-safe string comparison."""
    return hmac.compare_digest(first.encode("utf-8"), second.encode("utf-8"))


def create_access_token(
    *,
    user_id: uuid.UUID,
    session_id: uuid.UUID,
    settings: Settings | None = None,
    expires_delta: timedelta | None = None,
) -> tuple[str, int]:
    """Issue a signed JWT access token bound to a specific user and active session."""
    resolved = settings or get_settings()
    now = datetime.now(UTC)
    delta = expires_delta or timedelta(minutes=resolved.access_token_expire_minutes)
    expires_at = now + delta

    payload = {
        "sub": str(user_id),
        "sid": str(session_id),
        "jti": str(uuid.uuid4()),
        "iss": resolved.jwt_issuer,
        "aud": resolved.jwt_audience,
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
        "type": "access",
    }

    token = jwt.encode(
        payload,
        resolved.jwt_secret_key.get_secret_value(),
        algorithm=resolved.jwt_algorithm,
    )
    return token, max(1, int(delta.total_seconds()))


def decode_access_token(
    token: str,
    *,
    settings: Settings | None = None,
) -> AccessTokenClaims:
    """Verify and decode a JWT access token."""
    resolved = settings or get_settings()
    try:
        payload = jwt.decode(
            token,
            resolved.jwt_secret_key.get_secret_value(),
            algorithms=[resolved.jwt_algorithm],
            audience=resolved.jwt_audience,
            issuer=resolved.jwt_issuer,
            options={"require": ["sub", "sid", "jti", "iat", "exp", "iss", "aud", "type"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise UnauthorizedError("Access token has expired.", code="ACCESS_TOKEN_EXPIRED") from exc
    except jwt.PyJWTError as exc:
        raise UnauthorizedError("Invalid access token.", code="INVALID_ACCESS_TOKEN") from exc

    if payload.get("type") != "access":
        raise UnauthorizedError("Invalid token type.", code="INVALID_ACCESS_TOKEN")

    try:
        user_id = uuid.UUID(str(payload["sub"]))
        session_id = uuid.UUID(str(payload["sid"]))
        jti = str(payload["jti"])
        issued_at = datetime.fromtimestamp(int(payload["iat"]), tz=UTC)
        expires_at = datetime.fromtimestamp(int(payload["exp"]), tz=UTC)
    except (ValueError, KeyError, TypeError) as exc:
        raise UnauthorizedError(
            "Malformed access token claims.",
            code="INVALID_ACCESS_TOKEN",
        ) from exc

    return AccessTokenClaims(
        user_id=user_id,
        session_id=session_id,
        jti=jti,
        issued_at=issued_at,
        expires_at=expires_at,
    )
