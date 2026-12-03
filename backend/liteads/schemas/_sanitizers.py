"""Shared text and URL sanitizers for website and business profile schemas."""

from __future__ import annotations

import re

DISALLOWED_SCRIPT_PATTERNS = [
    re.compile(r"<\s*script", re.IGNORECASE),
    re.compile(r"javascript\s*:", re.IGNORECASE),
    re.compile(r"vbscript\s*:", re.IGNORECASE),
    re.compile(r"data\s*:\s*text\/html", re.IGNORECASE),
    re.compile(r"<\s*iframe", re.IGNORECASE),
    re.compile(r"<\s*object", re.IGNORECASE),
    re.compile(r"<\s*embed", re.IGNORECASE),
    re.compile(r"<\s*style", re.IGNORECASE),
    re.compile(r"\bon[a-z]+\s*=", re.IGNORECASE),
]


def sanitize_and_validate_text(v: str | None, field_name: str = "text") -> str | None:
    """Ensure text content contains no executable scripts or malicious tags."""
    if v is None:
        return None
    for pattern in DISALLOWED_SCRIPT_PATTERNS:
        if pattern.search(v):
            raise ValueError(
                f"Potentially unsafe HTML/JavaScript tags or event handlers detected in '{field_name}'."
            )
    return v


def validate_safe_url(url: str | None, field_name: str = "url") -> str | None:
    """Validate that URLs use safe protocols and no executable schemes."""
    if not url:
        return None
    url_stripped = url.strip()
    if any(pattern.search(url_stripped) for pattern in DISALLOWED_SCRIPT_PATTERNS):
        raise ValueError(f"Unsafe script or scheme in '{field_name}'.")
    if url_stripped.startswith(("/", "http://", "https://", "mailto:", "tel:")):
        return url_stripped
    raise ValueError(
        f"'{field_name}' must begin with http://, https://, mailto:, tel:, or a relative path (/)."
    )
