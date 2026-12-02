#!/usr/bin/env python3
"""Live-Staging 24-Hour Soak Test Harness (Runbook 10 Section 3.1).

Drives synthetic HTTP/HTTPS traffic against a live staging cluster:
- Ad requests:   POST /api/v1/ad/request (default 100 QPS)
- Clicks:        GET  /api/v1/event/track?type=click&... (default 5 QPS)
- Conversions:   POST /api/v1/event/conversion (default 0.5 QPS, is_test=True)
- Health probes: GET  /health/ready and GET /health/outbox

Safety & Security Guardrails:
- Fail-closed production-target guard: refuses to run when LITEADS_ENV / ENVIRONMENT
  is production OR when --base-url targets production-like hostnames unless an explicit
  --allow-production-target override is passed.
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
import os
from pathlib import Path
import sys
import time
from typing import Any
from urllib.parse import urlparse, urlunparse
import uuid

import httpx

PRODUCTION_HOST_INDICATORS = (
    "prod",
    "production",
    "bharattech.com",
    "rivinityads.com",
    "liteads.com",
    "rds.amazonaws.com",
    "azure.com",
)


def check_production_guardrail(base_url: str, allow_production: bool = False) -> None:
    """Fail closed if environment or target base URL indicates production."""
    if not base_url or not isinstance(base_url, str):
        raise ValueError("Target --base-url must be a non-empty URL.")

    parsed = urlparse(base_url.strip())
    if parsed.scheme.lower() not in ("http", "https") or not parsed.hostname:
        raise ValueError(f"Invalid --base-url '{base_url}': must include http:// or https:// and hostname.")

    if allow_production:
        return

    env_name = (
        os.getenv("LITEADS_ENV", "")
        or os.getenv("ENVIRONMENT", "")
        or os.getenv("LITEADS_ENVIRONMENT", "")
    ).strip().lower()
    if env_name in ("prod", "production"):
        raise PermissionError(
            "Refusing to run soak test in production environment without explicit --allow-production-target."
        )

    hostname = parsed.hostname.lower()
    if any(indicator in hostname for indicator in PRODUCTION_HOST_INDICATORS):
        raise PermissionError(
            f"Target hostname '{hostname}' indicates a production host. "
            "Refusing soak test without explicit --allow-production-target."
        )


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
    transport: httpx.AsyncBaseTransport | None = None,
) -> dict[str, Any]:
    """Execute the staging soak workload against a live HTTP/HTTPS cluster (or injected test transport)."""
    check_production_guardrail(base_url, allow_production=allow_production_target)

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

        try:
            await asyncio.gather(
                _run_paced_worker(
                    target_qps=ad_qps,
                    duration_seconds=duration_seconds,
                    concurrency=concurrency,
                    semaphore=semaphore,
                    action=do_ad_request,
                ),
                _run_paced_worker(
                    target_qps=click_qps,
                    duration_seconds=duration_seconds,
                    concurrency=concurrency,
                    semaphore=semaphore,
                    action=do_click,
                ),
                _run_paced_worker(
                    target_qps=conversion_qps,
                    duration_seconds=duration_seconds,
                    concurrency=concurrency,
                    semaphore=semaphore,
                    action=do_conversion,
                ),
            )
        finally:
            stop_health.set()
            await health_task

        elapsed = round(time.perf_counter() - t_begin, 3)

    total_attempted = sum(s.attempted for s in stats.values())
    total_failed = sum(s.failed for s in stats.values())
    overall_error_rate_pct = round((total_failed / total_attempted) * 100.0, 3) if total_attempted > 0 else 0.0
    ad_dict = stats["ad_request"].to_dict()

    passed = (
        total_attempted > 0
        and overall_error_rate_pct <= 1.0
        and ad_dict["latency_p95_ms"] <= 500.0
        and health_stats["ready_failures"] == 0
    )

    return {
        "mode": "soak",
        "base_url": clean_base,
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
            "click": stats["click"].to_dict(),
            "conversion": stats["conversion"].to_dict(),
        },
        "health_probes": health_stats,
        "summary": {
            "total_attempted": total_attempted,
            "total_failed": total_failed,
            "overall_error_rate_pct": overall_error_rate_pct,
            "thresholds": {
                "max_error_rate_pct": 1.0,
                "max_ad_p95_latency_ms": 500.0,
                "max_ready_failures": 0,
            },
            "passed": passed,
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
        help="Validate configuration and production-target guardrail without sending any HTTP traffic",
    )
    parser.add_argument(
        "--allow-production-target",
        action="store_true",
        help="Explicitly override production-target guardrail (staging soak drills should NOT need this)",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        check_production_guardrail(args.base_url, allow_production=args.allow_production_target)
    except Exception as exc:
        print(f"SOAK GUARDRAIL BLOCKED: {exc}", file=sys.stderr)
        return 1

    if args.dry_run:
        report: dict[str, Any] = {
            "mode": "dry_run",
            "base_url": args.base_url.rstrip("/"),
            "duration_requested_seconds": args.duration_seconds,
            "targets": {
                "ad_qps": args.ad_qps,
                "click_qps": args.click_qps,
                "conversion_qps": args.conversion_qps,
                "concurrency": args.concurrency,
            },
            "guardrail": "passed",
            "network_calls_made": 0,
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
