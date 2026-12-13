"""Tenant-scoped project filesystem storage service.

Provides isolated, deterministic file storage for website projects.
Derives all tenant access from backend-verified ownership records.
Enforces strict path canonicalization, symlink escape rejection,
file-type allowlists, and per-project storage quotas.
Internal server filesystem paths are NEVER exposed to clients.
"""

from __future__ import annotations

from datetime import datetime, timezone
import mimetypes
import os
from pathlib import Path
import shutil
from typing import Any
from urllib.parse import unquote

from liteads.common.logger import get_logger

logger = get_logger(__name__)

# Allowed file extensions for website assets
ALLOWED_EXTENSIONS: set[str] = {
    ".html", ".htm",
    ".css",
    ".js",
    ".json",
    ".svg",
    ".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico",
    ".txt", ".md",
    ".woff", ".woff2", ".ttf", ".eot",
}

# 5 MB max per file
MAX_FILE_SIZE_BYTES: int = 5 * 1024 * 1024

# 50 MB total quota per website project
MAX_PROJECT_QUOTA_BYTES: int = 50 * 1024 * 1024


class StorageError(Exception):
    """Base exception for website storage operations."""


class PathTraversalError(StorageError):
    """Raised when an attempted path escapes the tenant's project boundary."""


class SymlinkEscapeError(StorageError):
    """Raised when a symlink points outside the authorized project root."""


class StorageQuotaExceededError(StorageError):
    """Raised when a file or project exceeds its allocation quota."""


class InvalidFileTypeError(StorageError):
    """Raised when a file extension or MIME type is not permitted."""


class StorageFileNotFoundError(StorageError):
    """Raised when a requested file does not exist."""


class WebsiteStorageService:
    """Manages tenant-scoped, project-isolated filesystem storage."""

    def __init__(self, base_path: str | Path | None = None) -> None:
        if base_path is not None:
            self.base_dir = Path(base_path).resolve()
        else:
            env_path = os.getenv("WEBSITE_STORAGE_PATH")
            if env_path:
                self.base_dir = Path(env_path).resolve()
            else:
                # Default: backend/data/websites
                self.base_dir = (
                    Path(__file__).resolve().parent.parent.parent.parent / "data" / "websites"
                ).resolve()

        self.base_dir.mkdir(parents=True, exist_ok=True)

    def get_project_dir(self, owner_user_id: int, project_id: int) -> Path:
        """Resolve and canonicalize the dedicated root directory for a project."""
        if isinstance(owner_user_id, bool) or not isinstance(owner_user_id, int) or owner_user_id <= 0:
            raise ValueError(f"Invalid owner_user_id: {owner_user_id}")
        if isinstance(project_id, bool) or not isinstance(project_id, int) or project_id <= 0:
            raise ValueError(f"Invalid project_id: {project_id}")

        base_str = str(self.base_dir)
        base_prefix = base_str if base_str.endswith(os.sep) else base_str + os.sep
        candidate_dir = os.path.normpath(
            os.path.join(base_str, str(owner_user_id), str(project_id))
        )
        if not candidate_dir.startswith(base_prefix):
            raise PathTraversalError("Project directory resolution escaped storage base.")

        p_dir = Path(candidate_dir).resolve()
        if not p_dir.is_relative_to(self.base_dir):
            raise PathTraversalError("Project directory resolution escaped storage base.")
        if not os.path.normpath(str(p_dir)).startswith(base_prefix):
            raise PathTraversalError("Project directory resolution escaped storage base.")
        return p_dir

    @staticmethod
    def _validate_relative_path_tokens(raw_path: str) -> tuple[str, list[str]]:
        """Validate a relative path string against traversal, absolute paths, drive specs, and encodings."""
        if not raw_path or not isinstance(raw_path, str):
            raise PathTraversalError("Path cannot be empty.")

        if "\0" in raw_path or any(ord(ch) < 32 or ord(ch) == 127 for ch in raw_path):
            raise PathTraversalError("Invalid control character or null byte detected in file path.")

        # Reject encoded/double-encoded traversal, separator, drive, or null-byte smuggling.
        decoded = raw_path
        for _ in range(2):
            next_decoded = unquote(decoded)
            if next_decoded == decoded:
                break
            decoded = next_decoded
            if "\0" in decoded or any(ord(ch) < 32 or ord(ch) == 127 for ch in decoded):
                raise PathTraversalError("Invalid control character or null byte detected in encoded file path.")
            dec_norm = decoded.strip().replace("\\", "/")
            if dec_norm.startswith("/") or ":" in dec_norm:
                raise PathTraversalError("Absolute paths and drive letters are not permitted.")
            dec_parts = [p for p in dec_norm.split("/") if p]
            if ".." in dec_parts or "." in dec_parts:
                raise PathTraversalError(f"Encoded path traversal sequence detected in '{raw_path}'.")

        clean_path = raw_path.strip().replace("\\", "/")
        if not clean_path:
            raise PathTraversalError("Path cannot resolve to empty root.")
        if clean_path.startswith("/"):
            raise PathTraversalError(f"Absolute paths and leading slashes are not permitted: '{raw_path}'.")
        if ":" in clean_path:
            raise PathTraversalError(f"Drive letters and colons are not permitted in '{raw_path}'.")

        parts = [p for p in clean_path.split("/") if p]
        if not parts or ".." in parts or "." in parts:
            raise PathTraversalError(f"Path traversal sequence detected in '{raw_path}'.")

        return clean_path, parts

    def resolve_safe_path(
        self, owner_user_id: int, project_id: int, relative_path: str, must_exist: bool = False
    ) -> Path:
        """
        Resolve a relative path within the project directory.

        Enforces:
        - Rejection of null bytes and control characters
        - Rejection of leading slashes, UNC paths, and drive letters
        - Rejection of traversal components ('..') including URL-encoded forms
        - Lexical normalization and prefix containment before every filesystem call
        - Symlink escape verification across all directory levels under project root
        - Canonicalization boundary check via is_relative_to and trailing-separator prefix
        - Extension allowlist verification
        """
        project_root = self.get_project_dir(owner_user_id, project_id)
        root_str = str(project_root)
        root_prefix = root_str if root_str.endswith(os.sep) else root_str + os.sep
        clean_path, parts = self._validate_relative_path_tokens(relative_path)

        # Extension check
        suffix = Path(clean_path).suffix.lower()
        if not suffix or suffix not in ALLOWED_EXTENSIONS:
            raise InvalidFileTypeError(
                f"File extension '{suffix}' is not permitted. "
                f"Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}"
            )

        # Lexical containment and symlink verification BEFORE .resolve() so symlinks cannot be dereferenced
        current_rel = ""
        for part in parts:
            current_rel = part if not current_rel else os.path.join(current_rel, part)
            step_path = os.path.normpath(os.path.join(root_str, current_rel))
            if not step_path.startswith(root_prefix):
                raise PathTraversalError(
                    f"Path traversal sequence detected in '{relative_path}'."
                )
            if os.path.islink(step_path):
                raise SymlinkEscapeError(
                    f"Symlink at '{os.path.basename(step_path)}' is not permitted inside project storage."
                )

        # Lexical containment before .resolve(), then canonical boundary check
        candidate_str = os.path.normpath(os.path.join(root_str, clean_path))
        if not candidate_str.startswith(root_prefix):
            raise PathTraversalError(
                f"Resolved path escaped project root: '{relative_path}'."
            )

        target_path = Path(candidate_str).resolve()
        if not target_path.is_relative_to(project_root):
            raise PathTraversalError(
                f"Resolved path escaped project root: '{relative_path}'."
            )
        resolved_str = os.path.normpath(str(target_path))
        if not resolved_str.startswith(root_prefix):
            raise PathTraversalError(
                f"Resolved path escaped project root: '{relative_path}'."
            )

        if must_exist and not target_path.exists():
            raise StorageFileNotFoundError(f"File not found: '{clean_path}'.")

        return target_path

    def get_project_total_size(self, owner_user_id: int, project_id: int) -> int:
        """Calculate total storage consumed by all files in a project."""
        project_root = self.get_project_dir(owner_user_id, project_id)
        if not project_root.exists():
            return 0

        total_bytes = 0
        for entry in project_root.rglob("*"):
            if entry.is_file() and not entry.is_symlink():
                try:
                    total_bytes += entry.stat().st_size
                except OSError:
                    pass
        return total_bytes

    def get_project_usage(self, owner_user_id: int, project_id: int) -> dict[str, Any]:
        """Return usage summary for a project."""
        project_root = self.get_project_dir(owner_user_id, project_id)
        if not project_root.exists():
            return {
                "project_id": project_id,
                "total_size_bytes": 0,
                "file_count": 0,
                "quota_bytes": MAX_PROJECT_QUOTA_BYTES,
            }

        total_bytes = 0
        file_count = 0
        for entry in project_root.rglob("*"):
            if entry.is_file() and not entry.is_symlink():
                try:
                    total_bytes += entry.stat().st_size
                    file_count += 1
                except OSError:
                    pass

        return {
            "project_id": project_id,
            "total_size_bytes": total_bytes,
            "file_count": file_count,
            "quota_bytes": MAX_PROJECT_QUOTA_BYTES,
        }

    def save_file(
        self, owner_user_id: int, project_id: int, relative_path: str, content: bytes
    ) -> dict[str, Any]:
        """
        Store a file in the project's isolated directory.

        Returns safe metadata containing only project-relative paths.
        """
        if len(content) > MAX_FILE_SIZE_BYTES:
            raise StorageQuotaExceededError(
                f"File size ({len(content)} bytes) exceeds the maximum allowed ({MAX_FILE_SIZE_BYTES} bytes)."
            )

        target_path = self.resolve_safe_path(
            owner_user_id, project_id, relative_path, must_exist=False
        )

        # Quota accounting
        current_total = self.get_project_total_size(owner_user_id, project_id)
        existing_size = target_path.stat().st_size if target_path.exists() else 0
        new_total = current_total - existing_size + len(content)

        if new_total > MAX_PROJECT_QUOTA_BYTES:
            raise StorageQuotaExceededError(
                f"Project quota exceeded: operation requires {new_total} bytes, quota is {MAX_PROJECT_QUOTA_BYTES} bytes."
            )

        # Create parent directories safely
        target_path.parent.mkdir(parents=True, exist_ok=True)

        target_path.write_bytes(content)

        clean_rel = target_path.relative_to(self.get_project_dir(owner_user_id, project_id)).as_posix()
        mime_type, _ = mimetypes.guess_type(str(target_path))

        return {
            "path": clean_rel,
            "size_bytes": len(content),
            "content_type": mime_type or "application/octet-stream",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }

    def read_file(
        self, owner_user_id: int, project_id: int, relative_path: str
    ) -> tuple[bytes, str]:
        """Read a stored file and return (bytes, content_type)."""
        target_path = self.resolve_safe_path(
            owner_user_id, project_id, relative_path, must_exist=True
        )
        if not target_path.is_file():
            raise StorageFileNotFoundError(f"Target '{relative_path}' is not a regular file.")

        content = target_path.read_bytes()
        mime_type, _ = mimetypes.guess_type(str(target_path))
        return content, mime_type or "application/octet-stream"

    def delete_file(
        self, owner_user_id: int, project_id: int, relative_path: str
    ) -> bool:
        """Delete a file from the project directory. Returns True if deleted."""
        try:
            target_path = self.resolve_safe_path(
                owner_user_id, project_id, relative_path, must_exist=True
            )
        except StorageFileNotFoundError:
            return False

        if target_path.is_file():
            target_path.unlink()
            return True
        return False

    def list_files(
        self, owner_user_id: int, project_id: int
    ) -> list[dict[str, Any]]:
        """List all files in the project storage directory with safe relative paths."""
        project_root = self.get_project_dir(owner_user_id, project_id)
        if not project_root.exists():
            return []

        results: list[dict[str, Any]] = []
        for entry in project_root.rglob("*"):
            if entry.is_file() and not entry.is_symlink():
                try:
                    stat = entry.stat()
                    rel = entry.relative_to(project_root).as_posix()
                    mime_type, _ = mimetypes.guess_type(str(entry))
                    results.append({
                        "path": rel,
                        "size_bytes": stat.st_size,
                        "content_type": mime_type or "application/octet-stream",
                        "updated_at": datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat(),
                    })
                except OSError:
                    continue

        results.sort(key=lambda x: x["path"])
        return results

    def delete_project_storage(self, owner_user_id: int, project_id: int) -> bool:
        """Purge all stored assets for a project."""
        project_root = self.get_project_dir(owner_user_id, project_id)
        if project_root.exists() and project_root.is_dir():
            shutil.rmtree(project_root, ignore_errors=True)
            return True
        return False


website_storage = WebsiteStorageService()

