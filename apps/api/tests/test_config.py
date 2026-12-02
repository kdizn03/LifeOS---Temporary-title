from __future__ import annotations

import pytest

from app.core.config import Settings
from app.core.exceptions import ServiceUnavailableError
from app.services.ai.client import AIGateway


def test_settings_prefix_normalization() -> None:
    settings = Settings(api_v1_prefix="api/v1/")
    assert settings.api_v1_prefix == "/api/v1"


def test_ai_gateway_gracefully_disabled_without_key() -> None:
    settings = Settings.model_validate({"ai_enabled": False, "openai_api_key": ""})
    gateway = AIGateway(settings=settings)

    assert gateway.is_available is False
    with pytest.raises(ServiceUnavailableError):
        gateway.get_client()
