#!/usr/bin/env python3
"""Live-Staging 24-Hour Soak Test Harness (Runbook 10 Section 3.1).

Drives synthetic HTTP/HTTPS traffic against a live staging cluster:
- Ad requests:   POST /api/v1/ad/request (default 100 QPS)
- Clicks:        GET  /api/v1/event/track?type=click&... (default 5 QPS)
- Conversions:   POST /api/v1/event/conversion (default 0.5 QPS, is_test=True)
- Health probes: GET  /health/ready and GET /health/outbox

Safety & Security Guardrails:
- Fail-closed staging identity & host allowlist: live staging runs require an explicit
  staging environment (`LITEADS_ENV=staging`) and an explicitly configured staging host
  allowlist (`--allowed-staging-hosts` or `STAGING_SOAK_ALLOWED_HOSTS`). Empty, unset,
  unknown, or unallowlisted targets fail closed.
- Localhost-only testing (`--allow-localhost`) and `--dry-run` are supported for
  developer ergonomics but are strictly non-release-qualifying (`release_qualifying=False`).
- Requires full signed workload completion (`ad_request`, `click`, `conversion`) with zero
  unsigned skips (`skipped_unsigned == 0`) and both `ready_failures == 0` and
  `outbox_failures == 0` for a soak run to pass release criteria.
- Uses server-returned signed tracking URLs/click_tokens from ad responses, or signs
  events using an operator-supplied non-prod LITEADS_TRACKING__SECRET env var.
- Never hardcodes secrets, never prints secrets, and never invokes paid AI providers.
"""

from __future__ import annotations

import argparse
import asyncio
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
import hashlib
import hmac
import json
import math
import os
from pathlib import Path
import sys
import time
from typing import Any, Iterable
from urllib.parse import urlparse, urlunparse
import uuid

import httpx

ALLOWED_STAGING_ENVS = frozenset({"staging", "stage"})
ALLOWED_LOCAL_ENVS = frozenset({"", "dev", "development", "local", "test", "testing", "staging", "stage"})
PRODUCTION_ENVS = frozenset({"prod", "production"})
LOOPBACK_HOSTS = frozenset({"127.0.0.1", "localhost", "::1"})


def _parse_allowed_hosts(
    allowed_staging_hosts: str | Iterable[str] | None = None,
) -> list[str]:
    """Parse and validate an explicit list of allowed staging hostnames."""
    if allowed_staging_hosts is None:
        raw_items: Iterable[str] = os.getenv("STAGING_SOAK_ALLOWED_HOSTS", "").split(",")
    elif isinstance(allowed_staging_hosts, str):
        raw_items = allowed_staging_hosts.split(",")
    else:
        raw_items = []
        for entry in allowed_staging_hosts:
            raw_items.extend(str(entry).split(","))

    normalized: list[str] = []
    seen: set[str] = set()
    for raw in raw_items:
        host = raw.strip().lower().strip(".")
        if not host:
            continue
        if "*" in host or "://" in host or "/" in host or any(ch.isspace() for ch in host):
            raise ValueError(
                f"Invalid staging host allowlist entry '{raw}': specify exact hostnames without wildcards, schemes, or paths."
            )
        if host.startswith("[") and host.endswith("]"):
            host = host[1:-1]
        if host not in seen:
            seen.add(host)
            normalized.append(host)
    return normalized


def _inspect_env_settings() -> tuple[dict[str, str], str]:
    """Inspect explicit environment variables without allowing conflicting prod values."""
    env_vars: dict[str, str] = {}
    for var_name in ("LITEADS_ENV", "ENVIRONMENT", "LITEADS_ENVIRONMENT"):
        val = (os.getenv(var_name, "") or "").strip().lower()
        if val:
            env_vars[var_name] = val
    primary_env = env_vars.get("LITEADS_ENV") or env_vars.get("ENVIRONMENT") or env_vars.get("LITEADS_ENVIRONMENT") or ""
    return env_vars, primary_env


def check_production_guardrail(
    base_url: str,
    allow_production: bool = False,
    *,
    allowed_staging_hosts: str | Iterable[str] | None = None,
    allow_localhost: bool = False,
) -> dict[str, Any]:
    """Fail closed unless target matches explicit staging env + allowlist (or localhost override)."""
    if not base_url or not isinstance(base_url, str):
        raise ValueError("Target --base-url must be a non-empty URL.")

    parsed = urlparse(base_url.strip())
    if parsed.scheme.lower() not in ("http", "https") or not parsed.hostname:
        raise ValueError(f"Invalid --base-url '{base_url}': must include http:// or https:// and hostname.")

    hostname = parsed.hostname.lower().strip(".")
    env_vars, primary_env = _inspect_env_settings()
    allowlist = _parse_allowed_hosts(allowed_staging_hosts)

    if allow_production:
        return {
            "target_mode": "production_override",
            "hostname": hostname,
            "environment": primary_env or "unset",
            "allowed_staging_hosts": allowlist,
            "is_loopback": hostname in LOOPBACK_HOSTS,
            "release_qualifying": False,
        }

    if any(val in PRODUCTION_ENVS for val in env_vars.values()):
        raise PermissionError(
            "Refusing to run soak test in production environment without explicit --allow-production-target."
        )

    if allow_localhost:
        if hostname not in LOOPBACK_HOSTS:
            raise PermissionError(
                f"--allow-localhost permits only loopback targets ({sorted(LOOPBACK_HOSTS)}), got '{hostname}'."
            )
        bad_envs = {k: v for k, v in env_vars.items() if v not in ALLOWED_LOCAL_ENVS}
        if bad_envs:
            raise PermissionError(
                f"Refusing localhost soak with non-local environment setting(s): {bad_envs}."
            )
        return {
            "target_mode": "localhost",
            "hostname": hostname,
            "environment": primary_env or "local",
            "allowed_staging_hosts": allowlist,
            "is_loopback": True,
            "release_qualifying": False,
        }

    if not env_vars:
        raise PermissionError(
            "Staging environment identity is unset. Set LITEADS_ENV=staging (or pass --allow-localhost for local non-release tests)."
        )

    non_staging_envs = {k: v for k, v in env_vars.items() if v not in ALLOWED_STAGING_ENVS}
    if non_staging_envs:
        raise PermissionError(
            f"Refusing live soak in non-staging environment ({non_staging_envs}); expected one of {sorted(ALLOWED_STAGING_ENVS)}."
        )

    if not allowlist:
        raise PermissionError(
            "No staging hosts allowlisted. Provide --allowed-staging-hosts or STAGING_SOAK_ALLOWED_HOSTS (or --allow-localhost for local testing)."
        )

    if hostname not in allowlist:
        raise PermissionError(
            f"Target hostname '{hostname}' is not in the configured staging host allowlist {allowlist}."
        )

    is_loopback = hostname in LOOPBACK_HOSTS
    return {
        "target_mode": "localhost" if is_loopback else "staging",
        "hostname": hostname,
        "environment": primary_env,
        "allowed_staging_hosts": allowlist,
        "is_loopback": is_loopback,
        "release_qualifying": not is_loopback,
    }


def validate_soak_parameters(
    *,
    duration_seconds: float,
    ad_qps: float,
    click_qps: float,
    conversion_qps: float,
    concurrency: int,
    health_interval_seconds: float,
    timeout_seconds: float,
    allow_partial_workload: bool = False,
) -> None:
    """Validate numeric soak inputs so zero/negative values fail cleanly instead of producing empty passes."""
    for name, value in (
        ("duration_seconds", duration_seconds),
        ("health_interval_seconds", health_interval_seconds),
        ("timeout_seconds", timeout_seconds),
    ):
        if not isinstance(value, (int, float)) or isinstance(value, bool) or not math.isfinite(value) or value <= 0:
            raise ValueError(f"{name} must be a finite number > 0 (got {value!r}).")

    if isinstance(concurrency, bool) or not isinstance(concurrency, int) or concurrency <= 0:
        raise ValueError(f"concurrency must be an integer >= 1 (got {concurrency!r}).")

    for name, qps in (
        ("ad_qps", ad_qps),
        ("click_qps", click_qps),
        ("conversion_qps", conversion_qps),
    ):
        if not isinstance(qps, (int, float)) or isinstance(qps, bool) or not math.isfinite(qps) or qps < 0:
            raise ValueError(f"{name} must be a finite number >= 0 (got {qps!r}).")

    if not allow_partial_workload:
        if ad_qps <= 0:
            raise ValueError("ad_qps must be > 0 in full soak mode (pass --allow-partial-workload to run reduced workloads).")
        if click_qps <= 0:
            raise ValueError("click_qps must be > 0 in full soak mode (pass --allow-partial-workload to run reduced workloads).")
        if conversion_qps <= 0:
            raise ValueError("conversion_qps must be > 0 in full soak mode (pass --allow-partial-workload to run reduced workloads).")
    elif (ad_qps + click_qps + conversion_qps) <= 0:
        raise ValueError("At least one workload QPS must be > 0 even when --allow-partial-workload is set.")


def _percentile(sorted_values: list[float], pct: float) -> float:
    if not sorted_values:
        return 0.0
    if len(sorted_values) == 1:
        return round(sorted_values[0], 2)
    rank = (pct / 100.0) * (len(sorted_values) - 1)
    low = int(rank)
    high = min(low + 1, len(sorted_values) - 1)
    frac = rank - low
    val = sorted_values[low] + (sorted_values[high] - sorted_values[low]) * frac
    return round(val, 2)


@dataclass
class WorkloadStats:
    attempted: int = 0
    succeeded: int = 0
    failed: int = 0
    skipped_unsigned: int = 0
    status_counts: dict[str, int] = field(default_factory=dict)
    latencies_ms: list[float] = field(default_factory=list)
    errors: dict[str, int] = field(default_factory=dict)

    def record(
        self,
        *,
        latency_ms: float,
        success: bool,
        status_code: int | None = None,
        error_msg: str | None = None,
    ) -> None:
        self.attempted += 1
        if status_code is not None:
            key = str(status_code)
            self.status_counts[key] = self.status_counts.get(key, 0) + 1
        if success:
            self.succeeded += 1
            self.latencies_ms.append(latency_ms)
        else:
            self.failed += 1
            err = error_msg or (f"HTTP {status_code}" if status_code is not None else "Request error")
            self.errors[err] = self.errors.get(err, 0) + 1

    def record_skipped(self) -> None:
        self.skipped_unsigned += 1

    def to_dict(self) -> dict[str, Any]:
        ordered = sorted(self.latencies_ms)
        error_rate_pct = round((self.failed / self.attempted) * 100.0, 3) if self.attempted > 0 else 0.0
        return {
            "attempted": self.attempted,
            "succeeded": self.succeeded,
            "failed": self.failed,
            "skipped": self.skipped_unsigned,
            "skipped_unsigned": self.skipped_unsigned,
            "error_rate_pct": error_rate_pct,
            "status_counts": dict(sorted(self.status_counts.items())),
            "latency_p50_ms": _percentile(ordered, 50.0),
            "latency_p95_ms": _percentile(ordered, 95.0),
            "latency_p99_ms": _percentile(ordered, 99.0),
            "errors": dict(sorted(self.errors.items())),
        }


def _rewrite_url_to_base(target_url: str, base_url: str) -> str:
    """Keep path and query from a server-returned tracking URL while targeting base_url."""
    parsed_target = urlparse(target_url)
    parsed_base = urlparse(base_url)
    if not parsed_target.scheme:
        return f"{base_url.rstrip('/')}/{target_url.lstrip('/')}"
    return urlunparse(
        (
            parsed_base.scheme,
            parsed_base.netloc,
            parsed_target.path,
            parsed_target.params,
            parsed_target.query,
            "",
        )
    )


def _sign_tracking_token(secret: str, request_id: str, ad_id: str, slot_id: str, ts: int) -> str:
    msg = f"{request_id}|{ad_id}|{slot_id}|{ts}".encode("utf-8")
    sig = hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()[:32]
    return f"{ts}.{sig}"


def _sign_click_token(secret: str, request_id: str, campaign_id: int, creative_id: int, ts: int) -> str:
    payload = f"{request_id}:{campaign_id}:{creative_id}:{ts}".encode("utf-8")
    sig = hmac.new(secret.encode("utf-8"), payload, hashlib.sha256).hexdigest()[:32]
    return f"{request_id}.{campaign_id}.{creative_id}.{ts}.{sig}"


def _sign_conversion_payload(
    secret: str,
    campaign_id: int,
    order_id: str,
    value: float,
    currency: str,
    ts: int,
) -> str:
    msg = f"{campaign_id}|{order_id}|{value:.4f}|{currency.upper()}|{ts}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


async def _run_paced_worker(
    *,
    target_qps: float,
    duration_seconds: float,
    concurrency: int,
    semaphore: asyncio.Semaphore,
    action: Any,
) -> None:
    if target_qps <= 0 or duration_seconds <= 0:
        return
    interval = 1.0 / target_qps
    start = time.perf_counter()
    deadline = start + duration_seconds
    next_tick = start
    tasks: set[asyncio.Task[Any]] = set()

    while True:
        now = time.perf_counter()
        if now >= deadline:
            break
        if now < next_tick:
            await asyncio.sleep(min(next_tick - now, deadline - now))
            continue

        next_tick += interval
        await semaphore.acquire()
        task = asyncio.create_task(_run_with_semaphore(semaphore, action))
        tasks.add(task)
        task.add_done_callback(tasks.discard)

    if tasks:
        await asyncio.gather(*tasks, return_exceptions=True)


async def _run_with_semaphore(semaphore: asyncio.Semaphore, coro_fn: Any) -> None:
    try:
        await coro_fn()
    finally:
        semaphore.release()


async def run_soak(
    *,
    base_url: str,
    duration_seconds: float = 86400.0,
    ad_qps: float = 100.0,
    click_qps: float = 5.0,
    conversion_qps: float = 0.5,
    concurrency: int = 32,
    slot_id: str = "staging_soak_slot",
    api_key: str | None = None,
    health_interval_seconds: float = 30.0,
    timeout_seconds: float = 10.0,
    allow_production_target: bool = False,
    allowed_staging_hosts: str | Iterable[str] | None = None,
    allow_localhost: bool = False,
    allow_partial_workload: bool = False,
    transport: httpx.AsyncBaseTransport | None = None,
) -> dict[str, Any]:
    """Execute the staging soak workload against a live HTTP/HTTPS cluster (or injected test transport)."""
    validate_soak_parameters(
        duration_seconds=duration_seconds,
        ad_qps=ad_qps,
        click_qps=click_qps,
        conversion_qps=conversion_qps,
        concurrency=concurrency,
        health_interval_seconds=health_interval_seconds,
        timeout_seconds=timeout_seconds,
        allow_partial_workload=allow_partial_workload,
    )
    guardrail_info = check_production_guardrail(
        base_url,
        allow_production=allow_production_target,
        allowed_staging_hosts=allowed_staging_hosts,
        allow_localhost=allow_localhost,
    )

    clean_base = base_url.rstrip("/")
    tracking_secret = os.getenv("LITEADS_TRACKING__SECRET") or os.getenv("LITEADS_TRACKING_SECRET") or ""

    stats = {
        "ad_request": WorkloadStats(),
        "click": WorkloadStats(),
        "conversion": WorkloadStats(),
    }
    health_stats = {
        "ready_checks": 0,
        "ready_failures": 0,
        "outbox_checks": 0,
        "outbox_failures": 0,
    }
    captured_clicks: deque[str] = deque(maxlen=1000)
    captured_conversions: deque[dict[str, Any]] = deque(maxlen=1000)
    semaphore = asyncio.Semaphore(max(1, concurrency))
    first_ad_settled = asyncio.Event()
    if ad_qps <= 0:
        first_ad_settled.set()

    headers: dict[str, str] = {"Content-Type": "application/json"}
    if api_key:
        headers["X-API-Key"] = api_key

    async with httpx.AsyncClient(
        base_url=clean_base,
        timeout=httpx.Timeout(timeout_seconds),
        headers=headers,
        transport=transport,
    ) as client:

        async def do_ad_request() -> None:
            uid = f"soak_user_{uuid.uuid4().hex[:12]}"
            payload = {
                "slot_id": slot_id,
                "user_id": uid,
                "device": {"os": "web"},
                "geo": {"country": "IN", "city": "Bengaluru"},
                "num_ads": 1,
            }
            t0 = time.perf_counter()
            try:
                resp = await client.post("/api/v1/ad/request", json=payload)
                lat_ms = (time.perf_counter() - t0) * 1000.0
                ok = resp.status_code == 200
                stats["ad_request"].record(latency_ms=lat_ms, success=ok, status_code=resp.status_code)
                if ok:
                    body = resp.json()
                    req_id = body.get("request_id", "")
                    for ad in body.get("ads") or []:
                        tracking = ad.get("tracking") or {}
                        click_url = tracking.get("click_url")
                        if click_url:
                            captured_clicks.append(_rewrite_url_to_base(click_url, clean_base))
                        click_token = tracking.get("click_token")
                        conv_url = tracking.get("conversion_url") or "/api/v1/event/conversion"
                        if click_token:
                            captured_conversions.append(
                                {
                                    "url": _rewrite_url_to_base(conv_url, clean_base),
                                    "click_token": click_token,
                                    "request_id": req_id,
                                    "campaign_id": ad.get("campaign_id"),
                                    "creative_id": ad.get("creative_id"),
                                }
                            )
            except Exception as exc:
                lat_ms = (time.perf_counter() - t0) * 1000.0
                stats["ad_request"].record(latency_ms=lat_ms, success=False, error_msg=type(exc).__name__)
            finally:
                first_ad_settled.set()

        async def do_click() -> None:
            url: str | None = captured_clicks.popleft() if captured_clicks else None
            if url is None and tracking_secret:
                req_id = f"soak_{uuid.uuid4().hex[:16]}"
                ad_id = "ad_1_1"
                ts = int(time.time())
                sig = _sign_tracking_token(tracking_secret, req_id, ad_id, slot_id, ts)
                url = f"/api/v1/event/track?type=click&req={req_id}&ad={ad_id}&slot={slot_id}&sig={sig}&sandbox=1"

            if url is None:
                stats["click"].record_skipped()
                return

            t0 = time.perf_counter()
            try:
                resp = await client.get(url)
                lat_ms = (time.perf_counter() - t0) * 1000.0
                stats["click"].record(
                    latency_ms=lat_ms,
                    success=(200 <= resp.status_code < 400),
                    status_code=resp.status_code,
                )
            except Exception as exc:
                lat_ms = (time.perf_counter() - t0) * 1000.0
                stats["click"].record(latency_ms=lat_ms, success=False, error_msg=type(exc).__name__)

        async def do_conversion() -> None:
            item = captured_conversions.popleft() if captured_conversions else None
            payload: dict[str, Any] | None = None
            target_url = "/api/v1/event/conversion"
            order_id = f"soak_order_{uuid.uuid4().hex[:16]}"

            if item is not None:
                target_url = item["url"]
                payload = {
                    "click_token": item["click_token"],
                    "order_id": order_id,
                    "conversion_value": 10.0,
                    "currency": "INR",
                    "is_test": True,
                }
            elif tracking_secret:
                ts = int(time.time())
                req_id = f"soak_{uuid.uuid4().hex[:16]}"
                token = _sign_click_token(tracking_secret, req_id, 1, 1, ts)
                sig = _sign_conversion_payload(tracking_secret, 1, order_id, 10.0, "INR", ts)
                payload = {
                    "click_token": token,
                    "campaign_id": 1,
                    "creative_id": 1,
                    "order_id": order_id,
                    "conversion_value": 10.0,
                    "currency": "INR",
                    "timestamp": ts,
                    "signature": sig,
                    "is_test": True,
                }

            if payload is None:
                stats["conversion"].record_skipped()
                return

            t0 = time.perf_counter()
            try:
                resp = await client.post(target_url, json=payload)
                lat_ms = (time.perf_counter() - t0) * 1000.0
                stats["conversion"].record(
                    latency_ms=lat_ms,
                    success=(resp.status_code == 200),
                    status_code=resp.status_code,
                )
            except Exception as exc:
                lat_ms = (time.perf_counter() - t0) * 1000.0
                stats["conversion"].record(latency_ms=lat_ms, success=False, error_msg=type(exc).__name__)

        async def poll_health_loop(stop_event: asyncio.Event) -> None:
            while not stop_event.is_set():
                health_stats["ready_checks"] += 1
                try:
                    r = await client.get("/health/ready")
                    if r.status_code != 200:
                        health_stats["ready_failures"] += 1
                except Exception:
                    health_stats["ready_failures"] += 1

                health_stats["outbox_checks"] += 1
                try:
                    o = await client.get("/health/outbox")
                    if o.status_code != 200:
                        health_stats["outbox_failures"] += 1
                except Exception:
                    health_stats["outbox_failures"] += 1

                try:
                    await asyncio.wait_for(stop_event.wait(), timeout=max(0.05, health_interval_seconds))
                except asyncio.TimeoutError:
                    pass

        stop_health = asyncio.Event()
        health_task = asyncio.create_task(poll_health_loop(stop_health))
        started_at = datetime.now(timezone.utc).isoformat()
        t_begin = time.perf_counter()
        soak_deadline = t_begin + duration_seconds

        async def _run_dependent_worker(target_qps: float, action: Any) -> None:
            if target_qps <= 0:
                return
            remaining_wait = soak_deadline - time.perf_counter()
            if remaining_wait > 0 and not tracking_secret:
                try:
                    await asyncio.wait_for(first_ad_settled.wait(), timeout=remaining_wait)
                except asyncio.TimeoutError:
                    pass
            remaining = soak_deadline - time.perf_counter()
            if remaining <= 0:
                return
            await _run_paced_worker(
                target_qps=target_qps,
                duration_seconds=remaining,
                concurrency=concurrency,
                semaphore=semaphore,
                action=action,
            )

        try:
            await asyncio.gather(
                _run_paced_worker(
                    target_qps=ad_qps,
                    duration_seconds=duration_seconds,
                    concurrency=concurrency,
                    semaphore=semaphore,
                    action=do_ad_request,
                ),
                _run_dependent_worker(click_qps, do_click),
                _run_dependent_worker(conversion_qps, do_conversion),
            )
        finally:
            stop_health.set()
            await health_task

        elapsed = round(time.perf_counter() - t_begin, 3)

    total_attempted = sum(s.attempted for s in stats.values())
    total_succeeded = sum(s.succeeded for s in stats.values())
    total_failed = sum(s.failed for s in stats.values())
    total_skipped = sum(s.skipped_unsigned for s in stats.values())
    overall_error_rate_pct = round((total_failed / total_attempted) * 100.0, 3) if total_attempted > 0 else 0.0
    ad_dict = stats["ad_request"].to_dict()
    click_dict = stats["click"].to_dict()
    conversion_dict = stats["conversion"].to_dict()

    failure_reasons: list[str] = []
    if total_attempted <= 0:
        failure_reasons.append("No requests were attempted across any workload.")
    if overall_error_rate_pct > 1.0:
        failure_reasons.append(
            f"Aggregate counted-request error rate {overall_error_rate_pct}% exceeds max threshold 1.0%."
        )
    if ad_qps > 0 and ad_dict["latency_p95_ms"] > 500.0:
        failure_reasons.append(
            f"Ad request p95 latency {ad_dict['latency_p95_ms']} ms exceeds max threshold 500.0 ms."
        )
    if health_stats["ready_checks"] <= 0:
        failure_reasons.append("Readiness health endpoint (/health/ready) executed 0 probes.")
    if health_stats["ready_failures"] > 0:
        failure_reasons.append(
            f"Readiness health check failures: {health_stats['ready_failures']} > 0."
        )
    if health_stats["outbox_checks"] <= 0:
        failure_reasons.append("Outbox health endpoint (/health/outbox) executed 0 probes.")
    if health_stats["outbox_failures"] > 0:
        failure_reasons.append(
            f"Outbox health check failures: {health_stats['outbox_failures']} > 0."
        )

    for w_name, qps_val in (("ad_request", ad_qps), ("click", click_qps), ("conversion", conversion_qps)):
        w_stats = stats[w_name]
        if (not allow_partial_workload or qps_val > 0) and w_stats.attempted <= 0:
            failure_reasons.append(
                f"Workload '{w_name}' (target_qps={qps_val}) executed 0 requests."
            )
        if w_stats.skipped_unsigned > 0:
            failure_reasons.append(
                f"Workload '{w_name}' skipped {w_stats.skipped_unsigned} unsigned event(s) without valid tracking token/secret."
            )

    passed = len(failure_reasons) == 0

    release_blockers: list[str] = list(failure_reasons)
    if allow_partial_workload:
        release_blockers.append(
            "Partial workload override (--allow-partial-workload) is not release-qualifying."
        )
    if not guardrail_info["release_qualifying"]:
        release_blockers.append(
            f"Target mode '{guardrail_info['target_mode']}' is not a live staging environment."
        )

    release_qualifying = passed and (not allow_partial_workload) and bool(guardrail_info["release_qualifying"])

    return {
        "mode": "soak",
        "base_url": clean_base,
        "target_mode": guardrail_info["target_mode"],
        "environment": guardrail_info["environment"],
        "allowed_staging_hosts": guardrail_info["allowed_staging_hosts"],
        "partial_workload": allow_partial_workload,
        "release_qualifying": release_qualifying,
        "started_at_utc": started_at,
        "completed_at_utc": datetime.now(timezone.utc).isoformat(),
        "duration_requested_seconds": duration_seconds,
        "duration_actual_seconds": elapsed,
        "targets": {
            "ad_qps": ad_qps,
            "click_qps": click_qps,
            "conversion_qps": conversion_qps,
            "concurrency": concurrency,
        },
        "workloads": {
            "ad_request": ad_dict,
            "click": click_dict,
            "conversion": conversion_dict,
        },
        "health_probes": health_stats,
        "summary": {
            "total_attempted": total_attempted,
            "total_succeeded": total_succeeded,
            "total_failed": total_failed,
            "total_skipped": total_skipped,
            "overall_error_rate_pct": overall_error_rate_pct,
            "thresholds": {
                "max_error_rate_pct": 1.0,
                "max_ad_p95_latency_ms": 500.0,
                "max_ready_failures": 0,
                "max_outbox_failures": 0,
                "max_skipped_unsigned": 0,
                "min_ready_checks": 1,
                "min_outbox_checks": 1,
                "require_full_workload": True,
                "require_staging_target": True,
            },
            "passed": passed,
            "release_qualifying": release_qualifying,
            "failure_reasons": failure_reasons,
            "release_blockers": release_blockers,
        },
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Runbook 10 live-staging soak harness (100 QPS ads, 5 QPS clicks, 0.5 QPS conversions)"
    )
    parser.add_argument(
        "--base-url",
        default="http://127.0.0.1:8000",
        help="Staging cluster base URL (default: http://127.0.0.1:8000)",
    )
    parser.add_argument(
        "--allowed-staging-hosts",
        default=None,
        help="Comma-separated allowlist of permitted staging hostnames (or set STAGING_SOAK_ALLOWED_HOSTS)",
    )
    parser.add_argument(
        "--allow-localhost",
        action="store_true",
        help="Permit non-release-qualifying local testing against 127.0.0.1 / localhost / ::1",
    )
    parser.add_argument(
        "--allow-partial-workload",
        action="store_true",
        help="Permit reduced/ad-only QPS configuration (non-release-qualifying)",
    )
    parser.add_argument(
        "--duration-seconds",
        type=float,
        default=86400.0,
        help="Soak test duration in seconds (default: 86400 = 24 hours)",
    )
    parser.add_argument("--ad-qps", type=float, default=100.0, help="Target ad request QPS (default: 100.0)")
    parser.add_argument("--click-qps", type=float, default=5.0, help="Target click tracking QPS (default: 5.0)")
    parser.add_argument(
        "--conversion-qps",
        type=float,
        default=0.5,
        help="Target conversion tracking QPS (default: 0.5)",
    )
    parser.add_argument("--concurrency", type=int, default=32, help="Max concurrent in-flight HTTP requests")
    parser.add_argument("--slot-id", default="staging_soak_slot", help="Target staging ad slot ID")
    parser.add_argument(
        "--api-key",
        default=os.getenv("STAGING_API_KEY"),
        help="Optional staging publisher API key (defaults to STAGING_API_KEY env var)",
    )
    parser.add_argument(
        "--health-interval-seconds",
        type=float,
        default=30.0,
        help="Interval between /health/ready and /health/outbox polls",
    )
    parser.add_argument("--timeout-seconds", type=float, default=10.0, help="HTTP request timeout in seconds")
    parser.add_argument("--output-json", type=Path, default=None, help="Optional file path to write JSON report")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate configuration and staging-target guardrail without sending HTTP traffic (non-release-qualifying)",
    )
    parser.add_argument(
        "--allow-production-target",
        action="store_true",
        help="Explicitly override production-target guardrail (never release-qualifying; staging drills MUST NOT use this)",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        validate_soak_parameters(
            duration_seconds=args.duration_seconds,
            ad_qps=args.ad_qps,
            click_qps=args.click_qps,
            conversion_qps=args.conversion_qps,
            concurrency=args.concurrency,
            health_interval_seconds=args.health_interval_seconds,
            timeout_seconds=args.timeout_seconds,
            allow_partial_workload=args.allow_partial_workload,
        )
        guardrail_info = check_production_guardrail(
            args.base_url,
            allow_production=args.allow_production_target,
            allowed_staging_hosts=args.allowed_staging_hosts,
            allow_localhost=args.allow_localhost,
        )
    except Exception as exc:
        print(f"SOAK GUARDRAIL BLOCKED: {exc}", file=sys.stderr)
        return 1

    if args.dry_run:
        report: dict[str, Any] = {
            "mode": "dry_run",
            "base_url": args.base_url.rstrip("/"),
            "target_mode": guardrail_info["target_mode"],
            "environment": guardrail_info["environment"],
            "allowed_staging_hosts": guardrail_info["allowed_staging_hosts"],
            "partial_workload": args.allow_partial_workload,
            "release_qualifying": False,
            "duration_requested_seconds": args.duration_seconds,
            "targets": {
                "ad_qps": args.ad_qps,
                "click_qps": args.click_qps,
                "conversion_qps": args.conversion_qps,
                "concurrency": args.concurrency,
            },
            "guardrail": "passed",
            "network_calls_made": 0,
            "summary": {
                "passed": False,
                "release_qualifying": False,
                "failure_reasons": [
                    "Dry-run mode executes zero traffic and does not qualify as a live staging soak."
                ],
            },
        }
    else:
        report = asyncio.run(
            run_soak(
                base_url=args.base_url,
                duration_seconds=args.duration_seconds,
                ad_qps=args.ad_qps,
                click_qps=args.click_qps,
                conversion_qps=args.conversion_qps,
                concurrency=args.concurrency,
                slot_id=args.slot_id,
                api_key=args.api_key,
                health_interval_seconds=args.health_interval_seconds,
                timeout_seconds=args.timeout_seconds,
                allow_production_target=args.allow_production_target,
                allowed_staging_hosts=args.allowed_staging_hosts,
                allow_localhost=args.allow_localhost,
                allow_partial_workload=args.allow_partial_workload,
            )
        )

    rendered = json.dumps(report, indent=2)
    if args.output_json:
        args.output_json.parent.mkdir(parents=True, exist_ok=True)
        args.output_json.write_text(rendered + "\n", encoding="utf-8")

    print(rendered)
    if args.dry_run:
        return 0
    return 0 if report["summary"]["passed"] else 1


if __name__ == "__main__":
    sys.exit(main())
