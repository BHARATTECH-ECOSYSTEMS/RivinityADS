#!/usr/bin/env python3
"""Validate RivinityADS fail-closed immutable production image contract (R-03).

Enforces:
1. `BACKEND_IMAGE` is set to a non-empty immutable OCI reference pinned with `@sha256:<64-lowercase-hex>`.
2. Rejects mutable tag-only references (`:latest`, `:v1.0.0`, `:dev-sha`), missing repository names,
   malformed digests, uppercase hex, whitespace, or schemes.
3. Verifies all 6 backend services in `backend/docker-compose.prod.yml` (`migration`, `ad-server`,
   `webhook-worker`, `optimization-worker`, `notification-worker`, `digest-worker`) reference the exact
   same fail-closed `${BACKEND_IMAGE:?...}` expression and contain zero `build:` blocks or `dev-sha`
   / `IMAGE_TAG` fallbacks.
"""

from __future__ import annotations

import argparse
import os
from pathlib import Path
import re
import sys
from typing import Iterable
import yaml

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
DEFAULT_PROD_COMPOSE = REPO_ROOT / "backend" / "docker-compose.prod.yml"

BACKEND_SERVICES: tuple[str, ...] = (
    "migration",
    "ad-server",
    "webhook-worker",
    "optimization-worker",
    "notification-worker",
    "digest-worker",
)

EXPECTED_COMPOSE_IMAGE_EXPRESSION = (
    "${BACKEND_IMAGE:?BACKEND_IMAGE must be set to an immutable @sha256:<64-hex-digest> image reference}"
)

_DIGEST_RE = re.compile(r"^sha256:[0-9a-f]{64}$")
_REGISTRY_WITH_PORT_RE = re.compile(r"^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::[0-9]{1,5})?$")
_REPO_SEGMENT_RE = re.compile(r"^[a-z0-9]+(?:[._-][a-z0-9]+)*$")
_INFO_TAG_RE = re.compile(r"^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$")
_REQUIRED_VAR_EXPR_RE = re.compile(r"^\$\{BACKEND_IMAGE:\?[^}]+\}$")


def validate_backend_image_ref(image_ref: str | None) -> str:
    """Validate that `BACKEND_IMAGE` is an immutable `@sha256:<64-lowercase-hex>` OCI image reference."""
    if image_ref is None:
        raise ValueError("BACKEND_IMAGE is missing/unset; expected <registry>/<repo>@sha256:<64-lowercase-hex>.")
    if not isinstance(image_ref, str):
        raise ValueError("BACKEND_IMAGE must be a string.")
    if not image_ref or image_ref != image_ref.strip() or any(ch.isspace() for ch in image_ref):
        raise ValueError("BACKEND_IMAGE must be non-empty and contain no leading/trailing/internal whitespace.")
    if "://" in image_ref:
        raise ValueError("BACKEND_IMAGE must not include a URL scheme (://).")

    if image_ref.count("@") != 1:
        raise ValueError(
            f"BACKEND_IMAGE '{image_ref}' must include exactly one immutable '@sha256:<64-hex>' digest."
        )

    repo_and_tag, digest = image_ref.split("@", 1)
    if not _DIGEST_RE.match(digest):
        raise ValueError(
            f"BACKEND_IMAGE digest '{digest}' is invalid; expected '@sha256:<64 lowercase hex characters>'."
        )

    if not repo_and_tag:
        raise ValueError("BACKEND_IMAGE is missing repository name before '@sha256:'.")

    # Split optional informational tag ONLY in the final path component (so registry:port/org/repo works cleanly).
    if "/" in repo_and_tag:
        prefix, last_part = repo_and_tag.rsplit("/", 1)
        if not prefix or not last_part:
            raise ValueError(f"BACKEND_IMAGE '{image_ref}' has empty path segments.")
        if ":" in last_part:
            repo_tail, info_tag = last_part.split(":", 1)
            if not _INFO_TAG_RE.match(info_tag):
                raise ValueError(f"BACKEND_IMAGE informational tag '{info_tag}' is invalid.")
            repo_path = f"{prefix}/{repo_tail}"
        else:
            repo_path = repo_and_tag
    else:
        if ":" in repo_and_tag:
            repo_tail, info_tag = repo_and_tag.split(":", 1)
            if not _INFO_TAG_RE.match(info_tag):
                raise ValueError(f"BACKEND_IMAGE informational tag '{info_tag}' is invalid.")
            repo_path = repo_tail
        else:
            repo_path = repo_and_tag

    segments = repo_path.split("/")
    if any(not seg for seg in segments):
        raise ValueError(f"BACKEND_IMAGE '{image_ref}' contains empty repository path segments.")

    if len(segments) >= 2 and ("." in segments[0] or ":" in segments[0] or segments[0] == "localhost"):
        if not _REGISTRY_WITH_PORT_RE.match(segments[0]):
            raise ValueError(f"BACKEND_IMAGE registry host '{segments[0]}' is invalid.")
        path_segments = segments[1:]
    else:
        path_segments = segments

    for seg in path_segments:
        if not _REPO_SEGMENT_RE.match(seg):
            raise ValueError(
                f"BACKEND_IMAGE repository segment '{seg}' is invalid (expected lowercase OCI repository name)."
            )

    return image_ref


def validate_prod_compose_image_contract(
    compose_path: Path = DEFAULT_PROD_COMPOSE,
    backend_services: Iterable[str] = BACKEND_SERVICES,
) -> str:
    """Verify production Compose enforces one identical fail-closed BACKEND_IMAGE contract without `build:`."""
    if not compose_path.exists():
        raise FileNotFoundError(f"Production Compose file not found: {compose_path}")

    raw_text = compose_path.read_text(encoding="utf-8")
    if "dev-sha" in raw_text:
        raise ValueError(f"{compose_path} still references forbidden mutable fallback 'dev-sha'.")
    if "IMAGE_TAG" in raw_text:
        raise ValueError(f"{compose_path} must not use mutable IMAGE_TAG; use fail-closed BACKEND_IMAGE.")

    compose_data = yaml.safe_load(raw_text)
    if not isinstance(compose_data, dict) or not isinstance(compose_data.get("services"), dict):
        raise ValueError(f"Failed to parse services mapping from {compose_path}")

    services = compose_data["services"]
    observed_exprs: set[str] = set()
    for svc_name in backend_services:
        if svc_name not in services:
            raise ValueError(f"Required backend service '{svc_name}' missing from {compose_path}")
        svc = services[svc_name]
        if "build" in svc:
            raise ValueError(
                f"Service '{svc_name}' in {compose_path} must not define a host 'build:' block in production."
            )
        image_expr = svc.get("image")
        if not isinstance(image_expr, str) or not _REQUIRED_VAR_EXPR_RE.match(image_expr.strip()):
            raise ValueError(
                f"Service '{svc_name}' in {compose_path} must use required syntax "
                f"'${{BACKEND_IMAGE:?...}}', got {image_expr!r}."
            )
        if ":-" in image_expr or ":latest" in image_expr:
            raise ValueError(
                f"Service '{svc_name}' in {compose_path} contains forbidden default/mutable fallback: {image_expr!r}"
            )
        observed_exprs.add(image_expr.strip())

    if len(observed_exprs) != 1:
        raise ValueError(
            f"All backend services must share the exact same image contract expression, found: {sorted(observed_exprs)}"
        )

    return next(iter(observed_exprs))


def load_backend_image_from_env_file(env_file: Path) -> str | None:
    """Safely extract ONLY `BACKEND_IMAGE` from an env file without printing or exposing other variables."""
    if not env_file.exists():
        raise FileNotFoundError(f"Env file not found: {env_file}")

    found: str | None = None
    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        if key.strip() != "BACKEND_IMAGE":
            continue
        cleaned = val.strip()
        if len(cleaned) >= 2 and (
            (cleaned.startswith('"') and cleaned.endswith('"'))
            or (cleaned.startswith("'") and cleaned.endswith("'"))
        ):
            cleaned = cleaned[1:-1]
        found = cleaned
    return found


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Validate fail-closed production BACKEND_IMAGE @sha256 digest & docker-compose.prod.yml contract"
    )
    parser.add_argument(
        "--compose-file",
        type=Path,
        default=DEFAULT_PROD_COMPOSE,
        help="Path to production Compose file (default: backend/docker-compose.prod.yml)",
    )
    parser.add_argument(
        "--env-file",
        type=Path,
        default=None,
        help="Optional env file (e.g., .env.prod) from which to read BACKEND_IMAGE safely",
    )
    parser.add_argument(
        "--backend-image",
        default=None,
        help="Explicit BACKEND_IMAGE value to validate (defaults to --env-file or BACKEND_IMAGE env var)",
    )
    parser.add_argument(
        "--compose-only",
        action="store_true",
        help="Validate docker-compose.prod.yml contract structure without requiring BACKEND_IMAGE",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        expr = validate_prod_compose_image_contract(args.compose_file)
        if not args.compose_only:
            image_val = args.backend_image
            if image_val is None and args.env_file is not None:
                image_val = load_backend_image_from_env_file(args.env_file)
            if image_val is None:
                image_val = os.getenv("BACKEND_IMAGE")
            validated = validate_backend_image_ref(image_val)
            print(f"PROD IMAGE CONTRACT OK: compose={expr} backend_image={validated}")
        else:
            print(f"PROD COMPOSE CONTRACT OK: compose={expr}")
        return 0
    except Exception as exc:
        print(f"PROD IMAGE CONTRACT FAILED: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
