from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol

from openai import AsyncOpenAI

from app.core.config import Settings, get_settings
from app.core.exceptions import ServiceUnavailableError


@dataclass(frozen=True)
class AIToolDefinition:
    """Declarative specification for an authorized backend tool exposed to the AI orchestrator.

    Phase 6+ tools must ALWAYS invoke authorized domain services scoped to the
    authenticated user context—never direct SQL or database access.
    """

    name: str
    description: str
    parameters_schema: dict[str, Any]
    requires_confirmation: bool = False


class AIToolHandler(Protocol):
    async def execute(self, *, user_id: str, arguments: dict[str, Any]) -> dict[str, Any]: ...


class AIGateway:
    """Backend-controlled OpenAI client wrapper with explicit degraded-mode safety.

    Core LifeOS functionality never depends on AI availability.
    """

    def __init__(self, settings: Settings | None = None) -> None:
        self._settings = settings or get_settings()
        self._client: AsyncOpenAI | None = None

    @property
    def is_available(self) -> bool:
        return self._settings.is_ai_available

    @property
    def default_model(self) -> str:
        return self._settings.openai_default_model

    def get_client(self) -> AsyncOpenAI:
        if not self.is_available or self._settings.openai_api_key is None:
            raise ServiceUnavailableError(
                "AI services are currently disabled or unconfigured. "
                "Core LifeOS features remain fully available."
            )
        if self._client is None:
            self._client = AsyncOpenAI(
                api_key=self._settings.openai_api_key.get_secret_value()
            )
        return self._client
