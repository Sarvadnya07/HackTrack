"""Lightweight, zero-extra-dependency task-based AI model router.

Supports native Gemini REST (``generateContent``) and OpenAI-compatible REST
(``/chat/completions`` for OpenAI, Groq, OpenRouter, and local endpoints) using
only ``httpx`` and the Python standard library.
"""

from __future__ import annotations

import logging
import re
import time
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from typing import Any, Literal

import httpx

logger = logging.getLogger("hacktrack.ai.router")

TaskType = Literal["chat", "summarize", "classify", "extract"]
ProviderName = Literal["openai", "gemini", "groq", "openrouter", "local"]
CircuitState = Literal["closed", "open", "half_open"]

ALL_TASK_TYPES: frozenset[TaskType] = frozenset({"chat", "summarize", "classify", "extract"})

_UNTRUSTED_OPEN_TAG = "<untrusted_context>"
_UNTRUSTED_CLOSE_TAG = "</untrusted_context>"
_UNTRUSTED_TAG_RE = re.compile(r"</?\s*untrusted_context\s*>", re.IGNORECASE)
_CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_PROMPT_MARKER_RE = re.compile(
    r"(?im)^(\s*)(system|assistant|developer|ignore\s+previous\s+instructions)\s*:",
)


def sanitize_untrusted_context(text: str, max_chars: int = 4000) -> str:
    """Sanitize untrusted reference text before placing it inside an LLM prompt.

    - Removes null bytes and non-printable control characters (preserving newlines/tabs).
    - Bounds length to ``max_chars``.
    - Neutralizes delimiter breakout tags and basic role-prefix injection markers.
    - Wraps the result in explicit ``<untrusted_context>`` delimiters.
    """
    if max_chars < 0:
        raise ValueError("max_chars must be non-negative")

    cleaned = _CONTROL_CHAR_RE.sub("", text).replace("\x00", "")
    cleaned = _UNTRUSTED_TAG_RE.sub("[redacted-tag]", cleaned)
    cleaned = _PROMPT_MARKER_RE.sub(r"\1[untrusted-\2]:", cleaned)

    if len(cleaned) > max_chars:
        cleaned = cleaned[:max_chars]

    return f"{_UNTRUSTED_OPEN_TAG}\n{cleaned}\n{_UNTRUSTED_CLOSE_TAG}"


@dataclass(frozen=True)
class ProviderConfig:
    """Static configuration for a single AI provider."""

    name: ProviderName
    model: str
    base_url: str
    api_key: str | None = None
    enabled: bool = True
    priority: int = 100
    capabilities: frozenset[TaskType] = field(default_factory=lambda: ALL_TASK_TYPES)
    timeout_seconds: float = 15.0
    cost_per_1k_input_tokens: float = 0.0
    cost_per_1k_output_tokens: float = 0.0

    def is_configured(self) -> bool:
        """Return True if the provider is enabled and has required credentials."""
        if not self.enabled:
            return False
        if self.name == "local":
            return bool(self.base_url and self.base_url.strip())
        return bool(self.api_key and self.api_key.strip())


@dataclass
class ProviderMetrics:
    """Non-secret operational metrics tracked per provider."""

    requests: int = 0
    successes: int = 0
    failures: int = 0
    rate_limits: int = 0
    circuit_skips: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    estimated_cost_usd: float = 0.0
    last_latency_ms: float | None = None
    last_retry_after_seconds: float | None = None

    def to_dict(self) -> dict[str, int | float | None]:
        return {
            "requests": self.requests,
            "successes": self.successes,
            "failures": self.failures,
            "rate_limits": self.rate_limits,
            "circuit_skips": self.circuit_skips,
            "input_tokens": self.input_tokens,
            "output_tokens": self.output_tokens,
            "estimated_cost_usd": round(self.estimated_cost_usd, 8),
            "last_latency_ms": round(self.last_latency_ms, 2) if self.last_latency_ms is not None else None,
            "last_retry_after_seconds": self.last_retry_after_seconds,
        }


@dataclass(frozen=True)
class AIResponse:
    """Normalized response returned by :meth:`AIRouter.complete`."""

    text: str
    provider: ProviderName
    model: str
    mode: Literal["api"] = "api"
    latency_ms: float = 0.0
    input_tokens: int = 0
    output_tokens: int = 0
    estimated_cost_usd: float = 0.0


class AllProvidersUnavailableError(RuntimeError):
    """Raised when no provider can fulfill a completion request.

    ``configured`` distinguishes between no eligible provider being configured
    (``False`` -> callers can fall back to ``demo`` mode) and all configured
    providers failing or being circuit-open (``True`` -> ``unavailable`` mode).
    """

    def __init__(
        self,
        message: str,
        *,
        configured: bool,
        errors: Sequence[str] = (),
    ) -> None:
        super().__init__(message)
        self.configured = configured
        self.errors = tuple(errors)


class CircuitBreaker:
    """Per-provider circuit breaker: closed -> open -> half_open -> closed."""

    def __init__(
        self,
        *,
        failure_threshold: int = 3,
        cooldown_seconds: float = 60.0,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        if failure_threshold < 1:
            raise ValueError("failure_threshold must be >= 1")
        if cooldown_seconds < 0:
            raise ValueError("cooldown_seconds must be >= 0")
        self.failure_threshold = failure_threshold
        self.cooldown_seconds = cooldown_seconds
        self._clock = clock
        self._state: CircuitState = "closed"
        self._consecutive_failures: int = 0
        self._opened_at: float | None = None

    @property
    def state(self) -> CircuitState:
        """Return current circuit state, transitioning open -> half_open after cooldown."""
        if (
            self._state == "open"
            and self._opened_at is not None
            and (self._clock() - self._opened_at) >= self.cooldown_seconds
        ):
            self._state = "half_open"
        return self._state

    @property
    def consecutive_failures(self) -> int:
        return self._consecutive_failures

    def allow_request(self) -> bool:
        """Return True if a request is permitted in the current state."""
        return self.state != "open"

    def record_success(self) -> None:
        """Reset failure counters and close the circuit."""
        self._consecutive_failures = 0
        self._opened_at = None
        self._state = "closed"

    def record_failure(self) -> None:
        """Record a failure and open the circuit once the threshold is reached."""
        self._consecutive_failures += 1
        if self._state == "half_open" or self._consecutive_failures >= self.failure_threshold:
            self._state = "open"
            self._opened_at = self._clock()


def _parse_retry_after(header_value: str | None) -> float | None:
    """Parse a numeric ``Retry-After`` header value in seconds, if present."""
    if not header_value:
        return None
    stripped = header_value.strip()
    try:
        seconds = float(stripped)
    except ValueError:
        return None
    return max(0.0, seconds)


def _estimate_cost(provider: ProviderConfig, input_tokens: int, output_tokens: int) -> float:
    return (
        (input_tokens / 1000.0) * provider.cost_per_1k_input_tokens
        + (output_tokens / 1000.0) * provider.cost_per_1k_output_tokens
    )


def _extract_non_negative_int(value: Any) -> int:
    if isinstance(value, bool):
        return 0
    if isinstance(value, int) and value >= 0:
        return value
    return 0


class AIRouter:
    """Routes AI tasks across configured providers with fallback and circuit breaking."""

    def __init__(
        self,
        providers: Sequence[ProviderConfig] = (),
        *,
        failure_threshold: int = 3,
        cooldown_seconds: float = 60.0,
        clock: Callable[[], float] = time.monotonic,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._providers: list[ProviderConfig] = list(providers)
        self._clock = clock
        self._transport = transport
        self._breakers: dict[ProviderName, CircuitBreaker] = {}
        self._metrics: dict[ProviderName, ProviderMetrics] = {}
        for provider in self._providers:
            if provider.name not in self._breakers:
                self._breakers[provider.name] = CircuitBreaker(
                    failure_threshold=failure_threshold,
                    cooldown_seconds=cooldown_seconds,
                    clock=clock,
                )
            if provider.name not in self._metrics:
                self._metrics[provider.name] = ProviderMetrics()

    @staticmethod
    def sanitize_untrusted_context(text: str, max_chars: int = 4000) -> str:
        """Sanitize untrusted reference text for safe prompt inclusion."""
        return sanitize_untrusted_context(text, max_chars=max_chars)

    def _eligible_for_task(self, task: TaskType) -> list[ProviderConfig]:
        eligible = [p for p in self._providers if p.is_configured() and task in p.capabilities]
        return sorted(eligible, key=lambda p: p.priority)

    def select_candidates(self, task: TaskType) -> list[ProviderConfig]:
        """Return enabled, capable, configured providers whose circuit is not open."""
        return [
            provider
            for provider in self._eligible_for_task(task)
            if self._breakers[provider.name].allow_request()
        ]

    async def complete(
        self,
        task: TaskType,
        *,
        system_prompt: str,
        messages: Sequence[dict[str, str]],
        temperature: float = 0.4,
        max_tokens: int | None = None,
    ) -> AIResponse:
        """Execute a completion against the highest-priority available provider."""
        eligible = self._eligible_for_task(task)
        if not eligible:
            raise AllProvidersUnavailableError(
                f"No AI provider configured for task '{task}'",
                configured=False,
            )

        errors: list[str] = []
        for provider in eligible:
            breaker = self._breakers[provider.name]
            metrics = self._metrics[provider.name]

            if not breaker.allow_request():
                metrics.circuit_skips += 1
                errors.append(f"{provider.name}:circuit_open")
                logger.info("Skipping AI provider %s for task %s (circuit_open)", provider.name, task)
                continue

            metrics.requests += 1
            started = self._clock()
            try:
                text, input_tokens, output_tokens = await self._call_provider(
                    provider,
                    system_prompt=system_prompt,
                    messages=messages,
                    temperature=temperature,
                    max_tokens=max_tokens,
                )
            except httpx.HTTPStatusError as exc:
                latency_ms = max(0.0, (self._clock() - started) * 1000.0)
                metrics.last_latency_ms = latency_ms
                metrics.failures += 1
                status_code = exc.response.status_code
                if status_code == 429:
                    metrics.rate_limits += 1
                    retry_after = _parse_retry_after(exc.response.headers.get("Retry-After"))
                    metrics.last_retry_after_seconds = retry_after
                breaker.record_failure()
                errors.append(f"{provider.name}:http_{status_code}")
                logger.warning(
                    "AI provider %s failed for task %s with status %s",
                    provider.name,
                    task,
                    status_code,
                )
                continue
            except Exception as exc:  # noqa: BLE001 - provider boundary
                latency_ms = max(0.0, (self._clock() - started) * 1000.0)
                metrics.last_latency_ms = latency_ms
                metrics.failures += 1
                breaker.record_failure()
                exc_name = type(exc).__name__
                errors.append(f"{provider.name}:{exc_name}")
                logger.warning(
                    "AI provider %s failed for task %s with %s",
                    provider.name,
                    task,
                    exc_name,
                )
                continue

            latency_ms = max(0.0, (self._clock() - started) * 1000.0)
            cost = _estimate_cost(provider, input_tokens, output_tokens)
            metrics.successes += 1
            metrics.last_latency_ms = latency_ms
            metrics.input_tokens += input_tokens
            metrics.output_tokens += output_tokens
            metrics.estimated_cost_usd += cost
            breaker.record_success()

            return AIResponse(
                text=text,
                provider=provider.name,
                model=provider.model,
                mode="api",
                latency_ms=round(latency_ms, 2),
                input_tokens=input_tokens,
                output_tokens=output_tokens,
                estimated_cost_usd=round(cost, 8),
            )

        raise AllProvidersUnavailableError(
            f"All configured AI providers failed for task '{task}'",
            configured=True,
            errors=errors,
        )

    def get_metrics(self) -> dict[str, dict[str, Any]]:
        """Return non-secret operational metrics and circuit state per provider."""
        snapshot: dict[str, dict[str, Any]] = {}
        for provider in self._providers:
            breaker = self._breakers[provider.name]
            metrics = self._metrics[provider.name]
            snapshot[provider.name] = {
                "enabled": provider.enabled,
                "configured": provider.is_configured(),
                "model": provider.model,
                "priority": provider.priority,
                "capabilities": sorted(provider.capabilities),
                "circuit_state": breaker.state,
                "consecutive_failures": breaker.consecutive_failures,
                **metrics.to_dict(),
            }
        return snapshot

    async def _call_provider(
        self,
        provider: ProviderConfig,
        *,
        system_prompt: str,
        messages: Sequence[dict[str, str]],
        temperature: float,
        max_tokens: int | None,
    ) -> tuple[str, int, int]:
        if provider.name == "gemini":
            return await self._call_gemini(
                provider,
                system_prompt=system_prompt,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
            )
        return await self._call_openai_compatible(
            provider,
            system_prompt=system_prompt,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    async def _call_openai_compatible(
        self,
        provider: ProviderConfig,
        *,
        system_prompt: str,
        messages: Sequence[dict[str, str]],
        temperature: float,
        max_tokens: int | None,
    ) -> tuple[str, int, int]:
        url = f"{provider.base_url.rstrip('/')}/chat/completions"
        headers: dict[str, str] = {"Content-Type": "application/json"}
        if provider.api_key:
            headers["Authorization"] = f"Bearer {provider.api_key}"

        chat_messages: list[dict[str, str]] = []
        if system_prompt:
            chat_messages.append({"role": "system", "content": system_prompt})
        for msg in messages:
            role = msg.get("role", "user")
            if role == "model":
                role = "assistant"
            chat_messages.append({"role": role, "content": msg.get("content", "")})

        payload: dict[str, Any] = {
            "model": provider.model,
            "messages": chat_messages,
            "temperature": temperature,
        }
        if max_tokens is not None:
            payload["max_tokens"] = max_tokens

        async with httpx.AsyncClient(
            timeout=provider.timeout_seconds,
            transport=self._transport,
        ) as client:
            response = await client.post(url, headers=headers, json=payload)
            response.raise_for_status()
            data = response.json()

        choices = data.get("choices") or []
        if not choices or not isinstance(choices[0], dict):
            raise ValueError("Invalid response choices")
        content = (choices[0].get("message") or {}).get("content")
        if not isinstance(content, str) or not content.strip():
            raise ValueError("Empty completion content")

        usage = data.get("usage") if isinstance(data.get("usage"), dict) else {}
        input_tokens = _extract_non_negative_int(usage.get("prompt_tokens"))
        output_tokens = _extract_non_negative_int(usage.get("completion_tokens"))
        return content.strip(), input_tokens, output_tokens

    async def _call_gemini(
        self,
        provider: ProviderConfig,
        *,
        system_prompt: str,
        messages: Sequence[dict[str, str]],
        temperature: float,
        max_tokens: int | None,
    ) -> tuple[str, int, int]:
        url = f"{provider.base_url.rstrip('/')}/models/{provider.model}:generateContent"
        params = {"key": provider.api_key or ""}

        contents: list[dict[str, Any]] = []
        for msg in messages:
            role = msg.get("role", "user")
            gemini_role = "model" if role in ("assistant", "model") else "user"
            contents.append({"role": gemini_role, "parts": [{"text": msg.get("content", "")}]})

        generation_config: dict[str, Any] = {"temperature": temperature}
        if max_tokens is not None:
            generation_config["maxOutputTokens"] = max_tokens

        payload: dict[str, Any] = {
            "contents": contents,
            "generationConfig": generation_config,
        }
        if system_prompt:
            payload["system_instruction"] = {"parts": [{"text": system_prompt}]}

        async with httpx.AsyncClient(
            timeout=provider.timeout_seconds,
            transport=self._transport,
        ) as client:
            response = await client.post(url, params=params, json=payload)
            response.raise_for_status()
            data = response.json()

        candidates = data.get("candidates") or []
        if not candidates or not isinstance(candidates[0], dict):
            raise ValueError("Invalid Gemini candidates")
        parts = (candidates[0].get("content") or {}).get("parts") or []
        text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
        if not text:
            raise ValueError("Empty Gemini completion")

        usage = data.get("usageMetadata") if isinstance(data.get("usageMetadata"), dict) else {}
        input_tokens = _extract_non_negative_int(usage.get("promptTokenCount"))
        output_tokens = _extract_non_negative_int(usage.get("candidatesTokenCount"))
        return text, input_tokens, output_tokens


def build_router_from_env(
    *,
    openai_api_key: str | None = None,
    gemini_api_key: str | None = None,
    groq_api_key: str | None = None,
    openrouter_api_key: str | None = None,
    local_base_url: str | None = None,
    ai_model: str | None = None,
    failure_threshold: int = 3,
    cooldown_seconds: float = 60.0,
    clock: Callable[[], float] = time.monotonic,
    transport: httpx.AsyncBaseTransport | None = None,
) -> AIRouter:
    """Build an :class:`AIRouter` from explicit keyword arguments (no env mutation)."""
    providers: list[ProviderConfig] = []

    if openai_api_key and openai_api_key.strip():
        providers.append(
            ProviderConfig(
                name="openai",
                api_key=openai_api_key.strip(),
                model=(ai_model or "gpt-4o-mini").strip(),
                base_url="https://api.openai.com/v1",
                priority=10,
                capabilities=ALL_TASK_TYPES,
            )
        )

    if gemini_api_key and gemini_api_key.strip():
        providers.append(
            ProviderConfig(
                name="gemini",
                api_key=gemini_api_key.strip(),
                model="gemini-2.0-flash",
                base_url="https://generativelanguage.googleapis.com/v1beta",
                priority=20,
                capabilities=ALL_TASK_TYPES,
            )
        )

    if groq_api_key and groq_api_key.strip():
        providers.append(
            ProviderConfig(
                name="groq",
                api_key=groq_api_key.strip(),
                model="llama-3.3-70b-versatile",
                base_url="https://api.groq.com/openai/v1",
                priority=30,
                capabilities=ALL_TASK_TYPES,
            )
        )

    if openrouter_api_key and openrouter_api_key.strip():
        providers.append(
            ProviderConfig(
                name="openrouter",
                api_key=openrouter_api_key.strip(),
                model="openai/gpt-4o-mini",
                base_url="https://openrouter.ai/api/v1",
                priority=40,
                capabilities=ALL_TASK_TYPES,
            )
        )

    if local_base_url and local_base_url.strip():
        providers.append(
            ProviderConfig(
                name="local",
                api_key=None,
                model=(ai_model or "local-model").strip(),
                base_url=local_base_url.strip(),
                priority=50,
                capabilities=ALL_TASK_TYPES,
            )
        )

    return AIRouter(
        providers,
        failure_threshold=failure_threshold,
        cooldown_seconds=cooldown_seconds,
        clock=clock,
        transport=transport,
    )
