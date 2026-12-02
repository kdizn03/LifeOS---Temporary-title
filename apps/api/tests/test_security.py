from __future__ import annotations

import uuid
from datetime import timedelta

import pytest

from app.core.config import Settings
from app.core.exceptions import UnauthorizedError
from app.core.security import (
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)


def test_argon2id_password_hashing_and_verification() -> None:
    plain = "LifeOS-StrongPass!2026"
    hash_one = hash_password(plain)
    hash_two = hash_password(plain)

    assert hash_one.startswith("$argon2id$")
    assert hash_one != hash_two  # unique salt per hash
    assert verify_password(plain, hash_one) is True
    assert verify_password("WrongPassword!2026", hash_one) is False


def test_access_token_issuance_and_validation(test_settings: Settings) -> None:
    user_id = uuid.uuid4()
    session_id = uuid.uuid4()

    token, expires_in = create_access_token(
        user_id=user_id,
        session_id=session_id,
        settings=test_settings,
    )
    assert expires_in == test_settings.access_token_expire_minutes * 60

    claims = decode_access_token(token, settings=test_settings)
    assert claims.user_id == user_id
    assert claims.session_id == session_id


def test_expired_access_token_is_rejected(test_settings: Settings) -> None:
    token, _ = create_access_token(
        user_id=uuid.uuid4(),
        session_id=uuid.uuid4(),
        settings=test_settings,
        expires_delta=timedelta(seconds=-5),
    )

    with pytest.raises(UnauthorizedError) as exc_info:
        decode_access_token(token, settings=test_settings)

    assert exc_info.value.code == "ACCESS_TOKEN_EXPIRED"


def test_tampered_access_token_is_rejected(test_settings: Settings) -> None:
    token, _ = create_access_token(
        user_id=uuid.uuid4(),
        session_id=uuid.uuid4(),
        settings=test_settings,
    )
    tampered = f"{token[:-4]}xxxx"

    with pytest.raises(UnauthorizedError) as exc_info:
        decode_access_token(tampered, settings=test_settings)

    assert exc_info.value.code == "INVALID_ACCESS_TOKEN"


def test_refresh_token_hashing_is_deterministic_and_non_plaintext() -> None:
    raw = generate_refresh_token()
    digest = hash_refresh_token(raw)

    assert len(raw) >= 48
    assert len(digest) == 64
    assert digest != raw
    assert digest == hash_refresh_token(raw)
