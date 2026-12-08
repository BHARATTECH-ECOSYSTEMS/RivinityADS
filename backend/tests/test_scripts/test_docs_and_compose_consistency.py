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
    """Verify staging_soak_test.py enforces fail-closed env + host allowlist and non-qualifying --dry-run."""
    from scripts.staging_soak_test import check_production_guardrail, main as soak_main

    for env_var in ("LITEADS_ENV", "ENVIRONMENT", "LITEADS_ENVIRONMENT", "STAGING_SOAK_ALLOWED_HOSTS"):
        monkeypatch.delenv(env_var, raising=False)

    # 1. Empty / unset environment and missing allowlist must fail closed even for non-"prod" hostnames
    for url in (
        "https://api.example.com",
        "https://staging.example.com",
        "https://api.bharattech.com",
        "https://prod.example.com",
        "http://127.0.0.1:8000",
    ):
        with pytest.raises(PermissionError):
            check_production_guardrail(url)

    # 2. Unknown / non-staging / production environments fail closed even when host is allowlisted
    monkeypatch.setenv("STAGING_SOAK_ALLOWED_HOSTS", "staging.example.com")
    for bad_env in ("production", "prod", "dev", "local", "unknown"):
        monkeypatch.setenv("LITEADS_ENV", bad_env)
        with pytest.raises(PermissionError):
            check_production_guardrail("https://staging.example.com")

    # Conflicting env vars (staging + production) also fail closed
    monkeypatch.setenv("LITEADS_ENV", "staging")
    monkeypatch.setenv("ENVIRONMENT", "production")
    with pytest.raises(PermissionError):
        check_production_guardrail("https://staging.example.com")
    monkeypatch.delenv("ENVIRONMENT", raising=False)

    # 3. Valid staging env still rejects unallowlisted host (even without "prod" in hostname)
    with pytest.raises(PermissionError):
        check_production_guardrail("https://other-host.example.com")

    # 4. Valid staging env + explicit allowlisted staging host qualifies for live staging
    info = check_production_guardrail("https://staging.example.com")
    assert info["target_mode"] == "staging"
    assert info["release_qualifying"] is True

    # CLI override --allowed-staging-hosts also works when env var is unset
    monkeypatch.delenv("STAGING_SOAK_ALLOWED_HOSTS", raising=False)
    info_cli = check_production_guardrail(
        "https://staging-eu.internal:8443",
        allowed_staging_hosts="staging-eu.internal",
    )
    assert info_cli["target_mode"] == "staging"
    assert info_cli["release_qualifying"] is True

    # 5. Localhost testing with --allow-localhost is usable but strictly non-release-qualifying
    monkeypatch.delenv("LITEADS_ENV", raising=False)
    local_info = check_production_guardrail("http://127.0.0.1:8000", allow_localhost=True)
    assert local_info["target_mode"] == "localhost"
    assert local_info["release_qualifying"] is False

    # --allow-localhost still refuses remote hostnames and production env
    with pytest.raises(PermissionError):
        check_production_guardrail("https://staging.example.com", allow_localhost=True)
    monkeypatch.setenv("ENVIRONMENT", "production")
    with pytest.raises(PermissionError):
        check_production_guardrail("http://127.0.0.1:8000", allow_localhost=True)
    monkeypatch.delenv("ENVIRONMENT", raising=False)

    # 6. --dry-run executes 0 network calls and is NEVER release-qualifying evidence
    report_path = tmp_path / "soak_dry_run.json"
    rc_ok = soak_main(
        ["--dry-run", "--allow-localhost", "--base-url", "http://127.0.0.1:8000", "--output-json", str(report_path)]
    )
    assert rc_ok == 0
    dry_report = json.loads(report_path.read_text(encoding="utf-8"))
    assert dry_report["mode"] == "dry_run"
    assert dry_report["network_calls_made"] == 0
    assert dry_report["guardrail"] == "passed"
    assert dry_report["release_qualifying"] is False
    assert dry_report["summary"]["passed"] is False
    assert dry_report["summary"]["release_qualifying"] is False

    # Staging --dry-run validates staging identity + allowlist and still reports release_qualifying=False
    monkeypatch.setenv("LITEADS_ENV", "staging")
    rc_staging_dry = soak_main(
        [
            "--dry-run",
            "--base-url",
            "https://staging.example.com",
            "--allowed-staging-hosts",
            "staging.example.com",
            "--output-json",
            str(report_path),
        ]
    )
    assert rc_staging_dry == 0
    staging_dry_report = json.loads(report_path.read_text(encoding="utf-8"))
    assert staging_dry_report["mode"] == "dry_run"
    assert staging_dry_report["network_calls_made"] == 0
    assert staging_dry_report["release_qualifying"] is False

    # Unallowlisted host during --dry-run is blocked
    rc_blocked = soak_main(["--dry-run", "--base-url", "https://api.example.com"])
    assert rc_blocked != 0


def _make_soak_mock_handler(
    seen: dict[str, int],
    *,
    include_click_url: bool = True,
    include_click_token: bool = True,
    outbox_status: int = 200,
    ready_status: int = 200,
):
    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/api/v1/ad/request" and request.method == "POST":
            seen["ad"] += 1
            tracking: dict[str, str] = {
                "impression_url": "https://staging.example.com/api/v1/event/track?type=impression&req=req_soak_001&ad=ad_1_1&slot=staging_soak_slot&sig=1700000000.deadbeef",
                "conversion_url": "https://staging.example.com/api/v1/event/conversion",
            }
            if include_click_url:
                tracking["click_url"] = (
                    "https://staging.example.com/api/v1/event/track?type=click&req=req_soak_001&ad=ad_1_1&slot=staging_soak_slot&sig=1700000000.deadbeef"
                )
            if include_click_token:
                tracking["click_token"] = "req_soak_001.1.1.1700000000.cafebabe"
            return httpx.Response(
                200,
                json={
                    "request_id": "req_soak_001",
                    "ads": [
                        {
                            "ad_id": "ad_1_1",
                            "campaign_id": 1,
                            "creative_id": 1,
                            "tracking": tracking,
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
            return httpx.Response(ready_status, json={"ready": ready_status == 200})
        if path == "/health/outbox":
            seen["outbox"] += 1
            return httpx.Response(outbox_status, json={"status": "healthy" if outbox_status == 200 else "degraded"})
        return httpx.Response(404, json={"detail": "Unexpected route"})

    return handler


def test_staging_soak_harness_executes_signed_ad_click_conversion_and_health_with_mock_transport(monkeypatch):
    """Verify happy-path full soak executes ad -> signed click -> conversion + health probes and qualifies."""
    from scripts.staging_soak_test import run_soak

    for env_var in ("ENVIRONMENT", "LITEADS_ENVIRONMENT", "LITEADS_TRACKING__SECRET", "LITEADS_TRACKING_SECRET"):
        monkeypatch.delenv(env_var, raising=False)
    monkeypatch.setenv("LITEADS_ENV", "staging")
    monkeypatch.setenv("STAGING_SOAK_ALLOWED_HOSTS", "staging.example.com")

    seen = {"ad": 0, "click": 0, "conversion": 0, "ready": 0, "outbox": 0}
    report = asyncio.run(
        run_soak(
            base_url="https://staging.example.com",
            duration_seconds=0.35,
            ad_qps=20.0,
            click_qps=15.0,
            conversion_qps=10.0,
            concurrency=8,
            health_interval_seconds=0.1,
            transport=httpx.MockTransport(_make_soak_mock_handler(seen)),
        )
    )

    assert seen["ad"] >= 1
    assert seen["click"] >= 1
    assert seen["conversion"] >= 1
    assert seen["ready"] >= 1
    assert seen["outbox"] >= 1
    assert report["workloads"]["ad_request"]["succeeded"] == seen["ad"]
    assert report["workloads"]["click"]["succeeded"] == seen["click"]
    assert report["workloads"]["click"]["skipped"] == 0
    assert report["workloads"]["click"]["skipped_unsigned"] == 0
    assert report["workloads"]["conversion"]["succeeded"] == seen["conversion"]
    assert report["workloads"]["conversion"]["skipped"] == 0
    assert report["workloads"]["conversion"]["skipped_unsigned"] == 0
    assert report["health_probes"]["ready_failures"] == 0
    assert report["health_probes"]["outbox_failures"] == 0
    assert report["summary"]["overall_error_rate_pct"] == 0.0
    assert report["summary"]["thresholds"]["max_outbox_failures"] == 0
    assert report["summary"]["thresholds"]["max_ready_failures"] == 0
    assert report["summary"]["passed"] is True
    assert report["summary"]["failure_reasons"] == []
    assert report["release_qualifying"] is True
    assert report["summary"]["release_qualifying"] is True
    json.dumps(report)


def test_staging_soak_fails_on_outbox_health_failure_and_skipped_events(monkeypatch):
    """Verify outbox failures, skipped clicks, skipped conversions, and partial workloads cannot false-pass."""
    from scripts.staging_soak_test import run_soak

    for env_var in ("ENVIRONMENT", "LITEADS_ENVIRONMENT", "LITEADS_TRACKING__SECRET", "LITEADS_TRACKING_SECRET"):
        monkeypatch.delenv(env_var, raising=False)
    monkeypatch.setenv("LITEADS_ENV", "staging")
    monkeypatch.setenv("STAGING_SOAK_ALLOWED_HOSTS", "staging.example.com")

    # 1. Outbox health failure must fail the soak even when ready checks & HTTP error rates are 0%
    seen_outbox = {"ad": 0, "click": 0, "conversion": 0, "ready": 0, "outbox": 0}
    outbox_report = asyncio.run(
        run_soak(
            base_url="https://staging.example.com",
            duration_seconds=0.35,
            ad_qps=20.0,
            click_qps=15.0,
            conversion_qps=10.0,
            concurrency=8,
            health_interval_seconds=0.1,
            transport=httpx.MockTransport(_make_soak_mock_handler(seen_outbox, outbox_status=503)),
        )
    )
    assert outbox_report["health_probes"]["ready_failures"] == 0
    assert outbox_report["health_probes"]["outbox_failures"] >= 1
    assert outbox_report["summary"]["overall_error_rate_pct"] == 0.0
    assert outbox_report["summary"]["passed"] is False
    assert outbox_report["release_qualifying"] is False
    assert any("Outbox health check failures" in r for r in outbox_report["summary"]["failure_reasons"])

    # 2. Click skipped due to missing signed click_url must fail full soak
    seen_click = {"ad": 0, "click": 0, "conversion": 0, "ready": 0, "outbox": 0}
    click_skip_report = asyncio.run(
        run_soak(
            base_url="https://staging.example.com",
            duration_seconds=0.35,
            ad_qps=20.0,
            click_qps=15.0,
            conversion_qps=10.0,
            concurrency=8,
            health_interval_seconds=0.1,
            transport=httpx.MockTransport(_make_soak_mock_handler(seen_click, include_click_url=False)),
        )
    )
    assert seen_click["click"] == 0
    assert click_skip_report["workloads"]["click"]["skipped_unsigned"] >= 1
    assert click_skip_report["workloads"]["click"]["skipped"] >= 1
    assert click_skip_report["summary"]["passed"] is False
    assert click_skip_report["release_qualifying"] is False
    assert any("click" in r.lower() for r in click_skip_report["summary"]["failure_reasons"])

    # 3. Conversion skipped due to missing click_token must fail full soak
    seen_conv = {"ad": 0, "click": 0, "conversion": 0, "ready": 0, "outbox": 0}
    conv_skip_report = asyncio.run(
        run_soak(
            base_url="https://staging.example.com",
            duration_seconds=0.35,
            ad_qps=20.0,
            click_qps=15.0,
            conversion_qps=10.0,
            concurrency=8,
            health_interval_seconds=0.1,
            transport=httpx.MockTransport(_make_soak_mock_handler(seen_conv, include_click_token=False)),
        )
    )
    assert seen_conv["conversion"] == 0
    assert conv_skip_report["workloads"]["conversion"]["skipped_unsigned"] >= 1
    assert conv_skip_report["summary"]["passed"] is False
    assert conv_skip_report["release_qualifying"] is False
    assert any("conversion" in r.lower() for r in conv_skip_report["summary"]["failure_reasons"])

    # 4. Partial workload (--allow-partial-workload) executes only configured workloads and is NEVER release-qualifying
    seen_partial = {"ad": 0, "click": 0, "conversion": 0, "ready": 0, "outbox": 0}
    partial_report = asyncio.run(
        run_soak(
            base_url="https://staging.example.com",
            duration_seconds=0.25,
            ad_qps=20.0,
            click_qps=0.0,
            conversion_qps=0.0,
            concurrency=4,
            health_interval_seconds=0.1,
            allow_partial_workload=True,
            transport=httpx.MockTransport(_make_soak_mock_handler(seen_partial)),
        )
    )
    assert seen_partial["ad"] >= 1
    assert seen_partial["click"] == 0
    assert partial_report["partial_workload"] is True
    assert partial_report["release_qualifying"] is False
    assert partial_report["summary"]["release_qualifying"] is False


def test_staging_soak_rejects_invalid_cli_and_numeric_parameters(monkeypatch):
    """Verify zero/negative numeric CLI parameters fail cleanly with non-zero exit / ValueError."""
    from scripts.staging_soak_test import main as soak_main, validate_soak_parameters

    monkeypatch.setenv("LITEADS_ENV", "staging")
    monkeypatch.setenv("STAGING_SOAK_ALLOWED_HOSTS", "staging.example.com")

    invalid_param_cases = [
        {"duration_seconds": 0.0},
        {"duration_seconds": -5.0},
        {"concurrency": 0},
        {"concurrency": -2},
        {"health_interval_seconds": 0.0},
        {"health_interval_seconds": -1.0},
        {"timeout_seconds": 0.0},
        {"ad_qps": -1.0},
        {"click_qps": -0.5},
        {"conversion_qps": -0.1},
        {"ad_qps": 0.0},
        {"click_qps": 0.0},
        {"conversion_qps": 0.0},
    ]
    for override in invalid_param_cases:
        kwargs = {
            "duration_seconds": 1.0,
            "ad_qps": 10.0,
            "click_qps": 5.0,
            "conversion_qps": 1.0,
            "concurrency": 4,
            "health_interval_seconds": 1.0,
            "timeout_seconds": 5.0,
            **override,
        }
        with pytest.raises(ValueError):
            validate_soak_parameters(**kwargs)

    # CLI exits non-zero on invalid numeric inputs (even under --dry-run)
    for bad_args in (
        ["--dry-run", "--allow-localhost", "--duration-seconds", "0"],
        ["--dry-run", "--allow-localhost", "--duration-seconds", "-10"],
        ["--dry-run", "--allow-localhost", "--ad-qps", "-1"],
        ["--dry-run", "--allow-localhost", "--ad-qps", "0"],
        ["--dry-run", "--allow-localhost", "--concurrency", "0"],
        ["--dry-run", "--allow-localhost", "--health-interval-seconds", "0"],
    ):
        assert soak_main(bad_args) != 0


def test_documented_soak_cli_flags_match_script():
    """Verify staging_soak_test.py flags in Makefile and Runbook 10 match actual parser flags."""
    soak_script = REPO_ROOT / "backend" / "scripts" / "staging_soak_test.py"
    soak_flags = _get_argparse_flags(soak_script)
    assert {
        "--base-url",
        "--allowed-staging-hosts",
        "--allow-localhost",
        "--allow-partial-workload",
        "--duration-seconds",
        "--ad-qps",
        "--click-qps",
        "--conversion-qps",
        "--output-json",
        "--dry-run",
    }.issubset(soak_flags)

    for doc_path in (
        RUNBOOKS_DIR / "10_release_governance_and_soak_rehearsal.md",
        REPO_ROOT / "backend" / "Makefile",
    ):
        content = doc_path.read_text(encoding="utf-8")
        cmds = _extract_multiline_commands(content, r"python\s+.*staging_soak_test\.py")
        assert cmds, f"Expected staging_soak_test.py command in {doc_path.name}"
        for cmd in cmds:
            used_flags = re.findall(r"(?<!\w)(--[a-zA-Z0-9][a-zA-Z0-9-]*)", cmd)
            for flag in used_flags:
                assert flag in soak_flags, f"Unsupported flag '{flag}' in {doc_path.name}: {cmd}"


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
    """Verify all 6 backend services in docker-compose.prod.yml enforce fail-closed BACKEND_IMAGE without build:."""
    from scripts.validate_prod_image_contract import (
        BACKEND_SERVICES,
        validate_prod_compose_image_contract,
    )

    compose_text = PROD_COMPOSE_PATH.read_text(encoding="utf-8")
    assert ":latest" not in compose_text, "Production Compose must never use :latest"
    assert "dev-sha" not in compose_text, "Production Compose must never contain dev-sha fallback"
    assert "IMAGE_TAG" not in compose_text, "Production Compose must never use mutable IMAGE_TAG"

    expr = validate_prod_compose_image_contract(PROD_COMPOSE_PATH)
    assert expr.startswith("${BACKEND_IMAGE:?") and expr.endswith("}")

    compose_data = yaml.safe_load(compose_text)
    services = compose_data["services"]
    rendered_images: set[str] = set()
    for svc_name in BACKEND_SERVICES:
        svc = services[svc_name]
        assert "build" not in svc, f"Service '{svc_name}' in docker-compose.prod.yml must not declare build:"
        image_expr = svc.get("image")
        assert isinstance(image_expr, str) and image_expr.strip() == expr
        assert ":-" not in image_expr
        rendered_images.add(image_expr)

    assert len(rendered_images) == 1


def test_prod_image_contract_validator_enforces_immutable_sha256_digests(tmp_path: Path, monkeypatch):
    """Verify validate_prod_image_contract.py rejects missing/tag-only/malformed refs and accepts valid digests."""
    from scripts.validate_prod_image_contract import (
        main as image_contract_main,
        validate_backend_image_ref,
        validate_prod_compose_image_contract,
    )

    # 1. Missing, empty, whitespace, URL-scheme refs must fail
    for missing_ref in (None, "", "   ", " https://example.invalid/repo@sha256:" + "a" * 64, "https://example.invalid/repo@sha256:" + "a" * 64):
        with pytest.raises(ValueError):
            validate_backend_image_ref(missing_ref)

    # 2. Tag-only mutable references must fail
    for mutable_ref in (
        "rivinityads-backend:latest",
        "rivinityads-backend:v1.0.0",
        "rivinityads-backend:dev-sha",
        "example.invalid/rivinityads-backend:main",
        "example.invalid/rivinityads-backend",
    ):
        with pytest.raises(ValueError):
            validate_backend_image_ref(mutable_ref)

    # 3. Malformed digests must fail
    for malformed_ref in (
        "example.invalid/rivinityads-backend@sha256:abcd",  # too short
        "example.invalid/rivinityads-backend@sha256:" + "a" * 63 + "z",  # non-hex
        "example.invalid/rivinityads-backend@sha256:" + "A" * 64,  # uppercase hex
        "example.invalid/rivinityads-backend@sha512:" + "a" * 64,  # wrong algorithm
        "@sha256:" + "a" * 64,  # missing repo prefix
        "example.invalid/rivinityads-backend:v1@sha256:" + "a" * 64 + "@sha256:" + "b" * 64,  # extra @
        "example.invalid/rivinityads-backend@sha256:",  # empty digest
    ):
        with pytest.raises(ValueError):
            validate_backend_image_ref(malformed_ref)

    # 4. Valid immutable @sha256:<64-lowercase-hex> references pass (with or without informational tag / registry port)
    valid_refs = (
        "example.invalid/rivinityads-backend@sha256:" + "0" * 64,
        "registry.internal:5000/rivinityads/backend@sha256:" + "a1b2c3d4" * 8,
        "example.invalid/rivinityads-backend:1.2.3@sha256:" + "f" * 64,
        "rivinityads-backend@sha256:" + "0123456789abcdef" * 4,
    )
    for ref in valid_refs:
        assert validate_backend_image_ref(ref) == ref

    # 5. CLI & env-file validation checks (fail when unset/mutable, pass with valid @sha256)
    monkeypatch.delenv("BACKEND_IMAGE", raising=False)
    env_missing = tmp_path / "missing_image.env"
    env_missing.write_text("LITEADS_ENV=prod\n", encoding="utf-8")
    assert image_contract_main(["--compose-file", str(PROD_COMPOSE_PATH), "--env-file", str(env_missing)]) != 0

    env_mutable = tmp_path / "mutable_image.env"
    env_mutable.write_text("BACKEND_IMAGE=rivinityads-backend:dev-sha\n", encoding="utf-8")
    assert image_contract_main(["--compose-file", str(PROD_COMPOSE_PATH), "--env-file", str(env_mutable)]) != 0

    env_valid = tmp_path / "valid_image.env"
    env_valid.write_text(
        f"BACKEND_IMAGE=example.invalid/rivinityads-backend@sha256:{'0' * 64}\n",
        encoding="utf-8",
    )
    assert image_contract_main(["--compose-file", str(PROD_COMPOSE_PATH), "--env-file", str(env_valid)]) == 0

    # 6. Compose validator catches re-introduced build: or fallback expression
    bad_compose = tmp_path / "docker-compose.bad.yml"
    compose_data = yaml.safe_load(PROD_COMPOSE_PATH.read_text(encoding="utf-8"))
    compose_data["services"]["ad-server"]["build"] = {"context": "."}
    bad_compose.write_text(yaml.safe_dump(compose_data), encoding="utf-8")
    with pytest.raises(ValueError, match="build:"):
        validate_prod_compose_image_contract(bad_compose)


def test_operational_docs_synced_to_authoritative_alembic_head_and_rollback_runbooks():
    """Verify docs match Alembic head, fail-closed BACKEND_IMAGE @sha256 contract, zero --build fallbacks, and CI wiring."""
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

    rb01 = (RUNBOOKS_DIR / "01_deployment.md").read_text(encoding="utf-8")
    rb02 = (RUNBOOKS_DIR / "02_rollback.md").read_text(encoding="utf-8")
    rb10 = (RUNBOOKS_DIR / "10_release_governance_and_soak_rehearsal.md").read_text(encoding="utf-8")
    validator_script = REPO_ROOT / "backend" / "scripts" / "validate_prod_image_contract.py"
    validator_flags = _get_argparse_flags(validator_script)

    for doc_name, text in (
        ("01_deployment.md", rb01),
        ("02_rollback.md", rb02),
        ("10_release_governance_and_soak_rehearsal.md", rb10),
    ):
        assert "BACKEND_IMAGE" in text, f"{doc_name} must document mandatory BACKEND_IMAGE"
        assert "@sha256:" in text, f"{doc_name} must document immutable @sha256: digest"
        assert "validate_prod_image_contract.py" in text, f"{doc_name} must invoke validate_prod_image_contract.py"
        assert "--no-build" in text, f"{doc_name} must enforce --no-build deployments/rollbacks"
        assert "IMAGE_TAG" not in text, f"{doc_name} must not retain mutable IMAGE_TAG rollback fallback"
        assert "dev-sha" not in text, f"{doc_name} must not retain dev-sha fallback"
        assert not re.search(r"(?<!no-)--build\b", text), (
            f"{doc_name} must not contain local --build deployment/rollback fallback"
        )
        assert "post-PR #25" not in text, f"{doc_name} still contains stale post-PR #25 placeholder"

        for invocation in re.findall(r"python\s+[^\n`]*validate_prod_image_contract\.py[^\n`]*", text):
            for flag in re.findall(r"(?<!\w)(--[a-zA-Z0-9][a-zA-Z0-9-]*)", invocation):
                assert flag in validator_flags, f"Unsupported flag '{flag}' in {doc_name}: {invocation}"

    ci_text = (REPO_ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    assert "BACKEND_IMAGE=example.invalid/rivinityads-backend@sha256:" in ci_text
    assert "validate_prod_image_contract.py" in ci_text
