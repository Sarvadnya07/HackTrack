"""Task-based AI model router with fallback, circuit breaker, and metrics."""

from app.services.ai.router import (
    ALL_TASK_TYPES,
    AIResponse,
    AIRouter,
    AllProvidersUnavailableError,
    CircuitBreaker,
    CircuitState,
    ProviderConfig,
    ProviderMetrics,
    ProviderName,
    TaskType,
    build_router_from_env,
    sanitize_untrusted_context,
)

__all__ = [
    "ALL_TASK_TYPES",
    "AIResponse",
    "AIRouter",
    "AllProvidersUnavailableError",
    "CircuitBreaker",
    "CircuitState",
    "ProviderConfig",
    "ProviderMetrics",
    "ProviderName",
    "TaskType",
    "build_router_from_env",
    "sanitize_untrusted_context",
]
