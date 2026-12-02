"""
Deterministic Documentation, Runbook, Script CLI & Compose Consistency Tests (Prompt 4: P1-01 & P1-06).

Verifies:
1. No deployment doc (README.md, docs/runbooks/*.md) instructs copying a nonexistent root `.env.example` (`cp .env.example`).
2. Every `docker compose` command targeting `backend/docker-compose.prod.yml` in README.md and runbooks includes `--env-file`.
3. Every Compose service targeted by `docker compose ... <subcommand> <service>` in README.md and runbooks exists in `backend/docker-compose.prod.yml` (catching drift such as `proxy` vs `nginx`).
4. Every CLI flag passed to `backup_db.py` or `restore_db.py` in README.md and Runbooks 01/03 is supported by the actual argparse parser of each script.
5. `backend/docker-compose.prod.yml` and `backend/deployment/nginx/nginx.prod.conf` agree on TLS certificate paths and ACME webroot mount paths, and `README.md` + Runbook 01 document pre-startup TLS bootstrap.
"""

import asyncio
import json
from pathlib import Path
import re
import shlex
import subprocess
import sys
import httpx
import pytest
import yaml

REPO_ROOT = Path(__file__).resolve().parent.parent.parent.parent
README_PATH = REPO_ROOT / "README.md"
RUNBOOKS_DIR = REPO_ROOT / "docs" / "runbooks"
PROD_COMPOSE_PATH = REPO_ROOT / "backend" / "docker-compose.prod.yml"
NGINX_CONF_PATH = REPO_ROOT / "backend" / "deployment" / "nginx" / "nginx.prod.conf"
ENV_EXAMPLE_PATH = REPO_ROOT / "backend" / ".env.example"
BACKUP_SCRIPT_PATH = REPO_ROOT / "backend" / "scripts" / "backup_db.py"
RESTORE_SCRIPT_PATH = REPO_ROOT / "backend" / "scripts" / "restore_db.py"


def _iter_doc_files() -> list[Path]:
    files = [README_PATH]
    files.extend(sorted(RUNBOOKS_DIR.glob("*.md")))
    return files


def _extract_multiline_commands(text: str, prefix_regex: str) -> list[str]:
    """Join backslash-continued shell lines matching prefix_regex into full command strings."""
    lines = text.splitlines()
    commands: list[str] = []
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        # Strip leading markdown list bullet or shell prompt if any
        if re.search(prefix_regex, line) and not line.startswith("#"):
            buf = [line.rstrip("\\").strip()]
            while lines[i].rstrip().endswith("\\") and i + 1 < len(lines):
                i += 1
                buf.append(lines[i].strip().rstrip("\\").strip())
            commands.append(" ".join(buf))
        i += 1
    return commands


def _get_argparse_flags(script_path: Path) -> set[str]:
    """Run script --help and extract all supported --long and -short CLI flags."""
    proc = subprocess.run(
        [sys.executable, str(script_path), "--help"],
        capture_output=True,
        text=True,
        check=True,
    )
    return set(re.findall(r"(?<!\w)(--[a-zA-Z0-9][a-zA-Z0-9-]*|-[a-zA-Z])", proc.stdout))


def test_no_nonexistent_root_env_example_copy():
    """Verify docs reference `backend/.env.example` and never nonexistent root `.env.example`."""
    assert ENV_EXAMPLE_PATH.exists(), "backend/.env.example must exist"
    assert not (REPO_ROOT / ".env.example").exists(), "Root .env.example is expected not to exist"

    for doc_path in _iter_doc_files():
        content = doc_path.read_text(encoding="utf-8")
        # Catch `cp .env.example` or `cp ./.env.example` without `backend/`
        bad_matches = re.findall(r"\bcp\s+(?:\./)?\.env\.example\b", content)
        assert not bad_matches, f"{doc_path.name} instructs copying nonexistent root .env.example: {bad_matches}"
        # Also verify no reference to nonexistent release_migration.py
        assert "release_migration.py" not in content, (
            f"{doc_path.name} references nonexistent release_migration.py"
        )


def test_all_prod_compose_commands_include_env_file():
    """Verify every `docker compose ... docker-compose.prod.yml` invocation includes `--env-file`."""
    for doc_path in _iter_doc_files():
        content = doc_path.read_text(encoding="utf-8")
        cmds = _extract_multiline_commands(content, r"\bdocker\s+compose\b.*docker-compose\.prod\.yml")
        for cmd in cmds:
            assert "--env-file" in cmd, (
                f"Command in {doc_path.name} targets docker-compose.prod.yml without --env-file: {cmd}"
            )


def test_all_documented_compose_services_exist():
    """Verify every Compose service targeted in docs/runbooks exists in `backend/docker-compose.prod.yml`."""
    compose_data = yaml.safe_load(PROD_COMPOSE_PATH.read_text(encoding="utf-8"))
    defined_services = set(compose_data.get("services", {}).keys())
    assert "nginx" in defined_services
    assert "proxy" not in defined_services

    subcommands_taking_services = {"up", "run", "exec", "restart", "logs", "stop", "start", "rm", "ps"}
    flags_with_value = {
        "-f", "--file", "--env-file", "--profile", "-p", "--project-name",
        "-v", "--volume", "--entrypoint", "-w", "-u", "--user", "-e", "--env",
        "--tail", "-n", "--since", "--until",
    }

    for doc_path in _iter_doc_files():
        content = doc_path.read_text(encoding="utf-8")
        cmds = _extract_multiline_commands(content, r"\bdocker\s+compose\b.*docker-compose\.prod\.yml")
        for cmd in cmds:
            # Strip trailing shell chaining after && or ;
            first_cmd = re.split(r"\s*(?:&&|;)\s*", cmd)[0]
            try:
                tokens = shlex.split(first_cmd)
            except ValueError:
                tokens = first_cmd.split()

            if len(tokens) < 3 or tokens[0] != "docker" or tokens[1] != "compose":
                continue

            # Find subcommand
            idx = 2
            subcmd = None
            while idx < len(tokens):
                tok = tokens[idx]
                if tok in flags_with_value:
                    idx += 2
                    continue
                if tok.startswith("-"):
                    idx += 1
                    continue
                subcmd = tok
                idx += 1
                break

            if subcmd not in subcommands_taking_services:
                continue

            # Parse tokens after subcommand to find service name(s)
            services_referenced: list[str] = []
            expect_value = False
            for tok in tokens[idx:]:
                if expect_value:
                    expect_value = False
                    continue
                if tok in flags_with_value:
                    expect_value = True
                    continue
                if tok.startswith("-"):
                    continue
                services_referenced.append(tok)
                # For `run` or `exec`, first non-flag token is the service name; remaining tokens are container command
                if subcmd in ("run", "exec"):
                    break

            for svc in services_referenced:
                assert svc in defined_services, (
                    f"Nonexistent Compose service '{svc}' referenced in {doc_path.name} command: {cmd}"
                )


def test_documented_backup_and_restore_cli_flags_match_scripts():
    """Verify every CLI flag passed to backup_db.py / restore_db.py in README & Runbooks 01/03 is valid."""
    backup_flags = _get_argparse_flags(BACKUP_SCRIPT_PATH)
    restore_flags = _get_argparse_flags(RESTORE_SCRIPT_PATH)

    assert {"--db-url", "--backup-dir", "--encrypt", "--passphrase"}.issubset(backup_flags)
    assert {"--input", "--db-url", "--passphrase", "--verify", "--verify-only", "--allow-production-target"}.issubset(restore_flags)

    target_docs = [
        README_PATH,
        RUNBOOKS_DIR / "01_deployment.md",
        RUNBOOKS_DIR / "03_database_restore.md",
    ]
    for doc_path in target_docs:
        content = doc_path.read_text(encoding="utf-8")
        for script_name, valid_flags in (
            ("backup_db.py", backup_flags),
            ("restore_db.py", restore_flags),
        ):
            cmds = _extract_multiline_commands(content, rf"python\s+.*{re.escape(script_name)}")
            for cmd in cmds:
                used_flags = re.findall(r"(?<!\w)(--[a-zA-Z0-9][a-zA-Z0-9-]*)", cmd)
                for flag in used_flags:
                    assert flag in valid_flags, (
                        f"Unsupported flag '{flag}' for {script_name} in {doc_path.name}: {cmd}"
                    )


def test_compose_and_nginx_tls_mounts_and_bootstrap_docs_consistent():
    """Verify Compose, Nginx config, README, and Runbook 01 agree on TLS paths and pre-startup bootstrap."""
    compose_data = yaml.safe_load(PROD_COMPOSE_PATH.read_text(encoding="utf-8"))
    services = compose_data["services"]
    volumes = compose_data["volumes"]

    assert "certs_data" in volumes
    assert "certbot_webroot" in volumes
    assert "letsencrypt_data" in volumes

    nginx_vols = services["nginx"]["volumes"]
    assert "certs_data:/etc/nginx/certs:ro" in nginx_vols
    assert "certbot_webroot:/var/www/certbot:ro" in nginx_vols

    assert "certbot" in services
    certbot_svc = services["certbot"]
    assert ":latest" not in certbot_svc["image"]
    assert "tls" in certbot_svc.get("profiles", [])
    assert "certs_data:/etc/nginx/certs" in certbot_svc["volumes"]
    assert "certbot_webroot:/var/www/certbot" in certbot_svc["volumes"]
    assert "letsencrypt_data:/etc/letsencrypt" in certbot_svc["volumes"]

    nginx_conf = NGINX_CONF_PATH.read_text(encoding="utf-8")
    assert "ssl_certificate /etc/nginx/certs/fullchain.pem;" in nginx_conf
    assert "ssl_certificate_key /etc/nginx/certs/privkey.pem;" in nginx_conf
    assert "location /.well-known/acme-challenge/" in nginx_conf
    assert "root /var/www/certbot;" in nginx_conf

    # Verify README and Runbook 01 document TLS bootstrap, verification, and reload
    readme_text = README_PATH.read_text(encoding="utf-8")
    assert "certs_data" in readme_text
    assert "/etc/nginx/certs/fullchain.pem" in readme_text
    assert "/etc/nginx/certs/privkey.pem" in readme_text

    runbook_01_text = (RUNBOOKS_DIR / "01_deployment.md").read_text(encoding="utf-8")
    assert "/etc/nginx/certs/fullchain.pem" in runbook_01_text
    assert "/etc/nginx/certs/privkey.pem" in runbook_01_text
    assert "nginx -s reload" in runbook_01_text
    assert "certbot renew" in runbook_01_text


def test_staging_soak_guardrail_rejects_prod_and_allows_staging(tmp_path: Path, monkeypatch):
    """Verify staging_soak_test.py enforces fail-closed production guardrails and clean --dry-run."""
    from scripts.staging_soak_test import check_production_guardrail, main as soak_main

    for prod_url in ("https://api.bharattech.com", "https://prod.example.com", "https://ads.rivinityads.com"):
        with pytest.raises(PermissionError):
            check_production_guardrail(prod_url)

    monkeypatch.setenv("ENVIRONMENT", "production")
    with pytest.raises(PermissionError):
        check_production_guardrail("https://staging.example.com")
    monkeypatch.delenv("ENVIRONMENT", raising=False)

    check_production_guardrail("https://staging.example.com")
    check_production_guardrail("http://127.0.0.1:8000")

    report_path = tmp_path / "soak_dry_run.json"
    rc_ok = soak_main(["--dry-run", "--base-url", "http://127.0.0.1:8000", "--output-json", str(report_path)])
    assert rc_ok == 0
    dry_report = json.loads(report_path.read_text(encoding="utf-8"))
    assert dry_report["mode"] == "dry_run"
    assert dry_report["network_calls_made"] == 0
    assert dry_report["guardrail"] == "passed"

    rc_blocked = soak_main(["--dry-run", "--base-url", "https://prod.bharattech.com"])
    assert rc_blocked != 0


def test_staging_soak_harness_executes_signed_ad_click_conversion_and_health_with_mock_transport():
    """Verify run_soak executes ad request -> signed click -> test conversion + health polls via httpx MockTransport."""
    from scripts.staging_soak_test import run_soak

    seen = {"ad": 0, "click": 0, "conversion": 0, "ready": 0, "outbox": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/api/v1/ad/request" and request.method == "POST":
            seen["ad"] += 1
            return httpx.Response(
                200,
                json={
                    "request_id": "req_soak_001",
                    "ads": [
                        {
                            "ad_id": "ad_1_1",
                            "campaign_id": 1,
                            "creative_id": 1,
                            "tracking": {
                                "impression_url": "https://staging.example.com/api/v1/event/track?type=impression&req=req_soak_001&ad=ad_1_1&slot=staging_soak_slot&sig=1700000000.deadbeef",
                                "click_url": "https://staging.example.com/api/v1/event/track?type=click&req=req_soak_001&ad=ad_1_1&slot=staging_soak_slot&sig=1700000000.deadbeef",
                                "conversion_url": "https://staging.example.com/api/v1/event/conversion",
                                "click_token": "req_soak_001.1.1.1700000000.cafebabe",
                            },
                        }
                    ],
                    "count": 1,
                    "total": 1,
                },
            )
        if path == "/api/v1/event/track" and request.method == "GET":
            assert request.url.params.get("type") == "click"
            assert request.url.params.get("sig")
            seen["click"] += 1
            return httpx.Response(200, json={"success": True, "message": "Event recorded"})
        if path == "/api/v1/event/conversion" and request.method == "POST":
            body = json.loads(request.content.decode("utf-8"))
            assert body["click_token"] == "req_soak_001.1.1.1700000000.cafebabe"
            assert body["is_test"] is True
            assert body["currency"] == "INR"
            seen["conversion"] += 1
            return httpx.Response(200, json={"success": True, "is_test": True})
        if path == "/health/ready":
            seen["ready"] += 1
            return httpx.Response(200, json={"ready": True, "status": "ready"})
        if path == "/health/outbox":
            seen["outbox"] += 1
            return httpx.Response(200, json={"status": "healthy"})
        return httpx.Response(404, json={"detail": "Unexpected route"})

    report = asyncio.run(
        run_soak(
            base_url="https://staging.example.com",
            duration_seconds=0.35,
            ad_qps=20.0,
            click_qps=15.0,
            conversion_qps=10.0,
            concurrency=8,
            health_interval_seconds=0.1,
            transport=httpx.MockTransport(handler),
        )
    )

    assert seen["ad"] >= 1
    assert seen["click"] >= 1
    assert seen["conversion"] >= 1
    assert seen["ready"] >= 1
    assert seen["outbox"] >= 1
    assert report["workloads"]["ad_request"]["succeeded"] == seen["ad"]
    assert report["workloads"]["click"]["succeeded"] == seen["click"]
    assert report["workloads"]["conversion"]["succeeded"] == seen["conversion"]
    assert report["health_probes"]["ready_failures"] == 0
    assert report["summary"]["overall_error_rate_pct"] == 0.0
    assert report["summary"]["passed"] is True
    # Ensure report is strictly JSON-serializable
    json.dumps(report)


def test_runbook_security_accuracy_and_makefile_alignment():
    """Verify hardened runbooks avoid CLI secret args, align alert/service names, and Makefile has no stale Lua target."""
    rb01 = (RUNBOOKS_DIR / "01_deployment.md").read_text(encoding="utf-8")
    rb02 = (RUNBOOKS_DIR / "02_rollback.md").read_text(encoding="utf-8")
    rb03 = (RUNBOOKS_DIR / "03_database_restore.md").read_text(encoding="utf-8")
    rb07 = (RUNBOOKS_DIR / "07_financial_reconciliation.md").read_text(encoding="utf-8")
    rb10 = (RUNBOOKS_DIR / "10_release_governance_and_soak_rehearsal.md").read_text(encoding="utf-8")
    makefile_text = (REPO_ROOT / "backend" / "Makefile").read_text(encoding="utf-8")

    # 1. No CLI --passphrase argv secret exposure in deployment/restore runbooks
    assert "--passphrase " not in rb01
    assert "--passphrase " not in rb03

    # 2. Rollback runbook uses real alert_rules.yml alert names
    assert "AdServerElevatedErrorRate" in rb02
    assert "AdServerP95LatencyHigh" in rb02
    assert "LiteAdsHighHttpErrorRate" not in rb02
    assert "LiteAdsAdServingLatencyDegraded" not in rb02

    # 3. Financial reconciliation runbook uses real ReconciliationService & integer/INR schema
    assert "ReconciliationService" in rb07
    assert "reconcile_all_wallets" not in rb07
    assert "FinancialLedgerDiscrepancy" in rb07
    assert "LiteAdsFinancialLedgerDrift" not in rb07
    assert "gen_random_uuid()" not in rb07
    assert "'USD'" not in rb07
    assert "'INR'" in rb07

    # 4. Runbook 10 lists all 7 github-actions checks, CODEOWNERS caveat, and staging_soak_test.py
    for required_check in (
        "Backend Quality & Regression Gates",
        "Frontend Typecheck, Build & Unit Tests",
        "PostgreSQL Concurrency & Ledger Integration",
        "Playwright Real-Browser E2E Security Quality Gate",
        "Analyze (python)",
        "Analyze (javascript-typescript)",
        "Trivy Vulnerability Scan & Artifact SBOM",
    ):
        assert required_check in rb10
    assert "github-actions" in rb10
    assert ".github/CODEOWNERS" in rb10
    assert "staging_soak_test.py" in rb10

    # 5. Makefile does not reference nonexistent benchmark.lua
    assert "scripts/benchmark.lua" not in makefile_text
    assert "scripts/benchmark.py" in makefile_text
    assert "scripts/staging_soak_test.py" in makefile_text


def test_compose_backend_image_tag_and_digest_parameterization():
    """Verify all 6 backend services in docker-compose.prod.yml parameterize image tags/digests without :latest."""
    compose_data = yaml.safe_load(PROD_COMPOSE_PATH.read_text(encoding="utf-8"))
    services = compose_data["services"]

    backend_services = (
        "migration",
        "ad-server",
        "webhook-worker",
        "optimization-worker",
        "notification-worker",
        "digest-worker",
    )
    rendered_images: set[str] = set()
    for svc_name in backend_services:
        svc = services[svc_name]
        image_expr = svc.get("image")
        assert isinstance(image_expr, str) and image_expr.strip(), (
            f"Service '{svc_name}' in docker-compose.prod.yml must define an image: expression"
        )
        assert ":latest" not in image_expr, (
            f"Service '{svc_name}' must never use :latest in image expression: {image_expr}"
        )
        assert "BACKEND_IMAGE" in image_expr and "IMAGE_TAG" in image_expr, (
            f"Service '{svc_name}' image expression must support both BACKEND_IMAGE and IMAGE_TAG: {image_expr}"
        )
        rendered_images.add(image_expr)

    assert len(rendered_images) == 1, (
        f"All 6 backend services must share consistent image parameterization, found: {rendered_images}"
    )

    env_example_text = ENV_EXAMPLE_PATH.read_text(encoding="utf-8")
    assert "IMAGE_TAG=" in env_example_text
    assert "BACKEND_IMAGE=" in env_example_text
    assert ":latest" not in env_example_text


def test_operational_docs_synced_to_authoritative_alembic_head_and_rollback_runbooks():
    """Verify operational docs match live authoritative Alembic head and document IMAGE_TAG/--no-build rollback."""
    from liteads.common.alembic_utils import get_authoritative_alembic_head

    authoritative_head = get_authoritative_alembic_head(REPO_ROOT / "backend" / "alembic.ini")
    assert authoritative_head == "z5a6b7c8d9e0"

    doc_targets = (
        README_PATH,
        REPO_ROOT / "backend" / "README.md",
        RUNBOOKS_DIR / "03_database_restore.md",
        RUNBOOKS_DIR / "10_release_governance_and_soak_rehearsal.md",
    )
    for doc_path in doc_targets:
        text = doc_path.read_text(encoding="utf-8")
        assert authoritative_head in text, (
            f"{doc_path.relative_to(REPO_ROOT)} must document authoritative Alembic head '{authoritative_head}'"
        )
        assert "x3y4z5a6b7c8" not in text, (
            f"{doc_path.relative_to(REPO_ROOT)} still references stale head 'x3y4z5a6b7c8'"
        )

    rb02 = (RUNBOOKS_DIR / "02_rollback.md").read_text(encoding="utf-8")
    rb10 = (RUNBOOKS_DIR / "10_release_governance_and_soak_rehearsal.md").read_text(encoding="utf-8")
    for doc_name, text in (("02_rollback.md", rb02), ("10_release_governance_and_soak_rehearsal.md", rb10)):
        assert "IMAGE_TAG" in text, f"{doc_name} must document IMAGE_TAG rollback"
        assert "BACKEND_IMAGE" in text, f"{doc_name} must document BACKEND_IMAGE digest rollback"
        assert "--no-build" in text, f"{doc_name} must document --no-build image rollback"
        assert "post-PR #25" not in text, f"{doc_name} still contains stale post-PR #25 placeholder"
