"""
Monitoring, Exporters, Worker Heartbeats & Alertmanager Configuration Tests (Prompt 5: P1-02).

Verifies:
1. prometheus.yml, alert_rules.yml, alertmanager.yml, and blackbox.yml parse cleanly as valid YAML
   and conform to expected schemas (non-empty alertmanagers target, valid route/receivers, valid rules).
2. Every scrape target host in prometheus.yml maps to a real service in backend/docker-compose.prod.yml
   (or localhost for Prometheus self-scrape) and `redis:6379` is NOT scraped directly over HTTP.
3. Every metric referenced in alert_rules.yml exists either in the live RivinityADS Prometheus registry
   or in configured exporter/standard metrics (`up`, `pg_up`, `redis_up`, `probe_success`).
4. Every alert rule has balanced PromQL parentheses/brackets/braces, valid duration, severity, and summary/runbook.
5. Worker heartbeat metrics emit with distinct `worker_type` labels and sync cleanly from Redis.
6. Conversion and ledger discrepancy helpers emit real Prometheus metrics.
7. Zero real webhook URLs, tokens, or plaintext passwords are committed in monitoring YAML configs.
"""

import os
from pathlib import Path
import re
import shutil
import subprocess
import time
from unittest.mock import AsyncMock, patch
import pytest
import yaml
from prometheus_client import REGISTRY

from liteads.ad_server.middleware.metrics import (
    AD_CONVERSIONS_TOTAL,
    LEDGER_UNBALANCED_TRANSACTIONS_TOTAL,
    WORKER_HEARTBEAT_TYPES,
    WORKER_LAST_HEARTBEAT_TIMESTAMP,
    metrics_endpoint,
    publish_worker_heartbeat,
    record_conversion,
    record_ledger_discrepancy,
    record_worker_heartbeat,
    sync_worker_heartbeats_from_redis,
)

REPO_ROOT = Path(__file__).resolve().parent.parent.parent.parent
PROD_COMPOSE_PATH = REPO_ROOT / "backend" / "docker-compose.prod.yml"
PROMETHEUS_CFG_PATH = REPO_ROOT / "backend" / "deployment" / "prometheus" / "prometheus.yml"
ALERT_RULES_PATH = REPO_ROOT / "backend" / "deployment" / "prometheus" / "alert_rules.yml"
BLACKBOX_CFG_PATH = REPO_ROOT / "backend" / "deployment" / "prometheus" / "blackbox.yml"
ALERTMANAGER_CFG_PATH = REPO_ROOT / "backend" / "deployment" / "alertmanager" / "alertmanager.yml"
NGINX_PROD_CONF_PATH = REPO_ROOT / "backend" / "deployment" / "nginx" / "nginx.prod.conf"

EXPORTER_AND_BUILTIN_METRICS = {"up", "pg_up", "redis_up", "probe_success", "time"}
PROMQL_KEYWORDS_AND_LABELS = {
    "sum", "rate", "increase", "delta", "count", "histogram_quantile",
    "or", "and", "unless", "by", "without", "le", "status", "endpoint",
    "instance", "job", "error_category", "operation", "queue", "method",
    "stage", "cache_type", "query_type", "worker_type",
}


def _check_balanced_delimiters(expr: str) -> bool:
    stack: list[str] = []
    pairs = {")": "(", "]": "[", "}": "{"}
    in_quotes = False
    quote_char = ""
    escaped = False
    for ch in expr:
        if escaped:
            escaped = False
            continue
        if ch == "\\":
            escaped = True
            continue
        if in_quotes:
            if ch == quote_char:
                in_quotes = False
            continue
        if ch in ('"', "'"):
            in_quotes = True
            quote_char = ch
            continue
        if ch in ("(", "[", "{"):
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack[-1] != pairs[ch]:
                return False
            stack.pop()
    return not in_quotes and len(stack) == 0


def _registered_prometheus_names() -> set[str]:
    names: set[str] = set()
    for collector in REGISTRY.collect():
        names.add(collector.name)
        for sample in collector.samples:
            names.add(sample.name)
    return names


def test_monitoring_yaml_files_valid_and_linked():
    """Verify prometheus.yml, alert_rules.yml, alertmanager.yml, and blackbox.yml parse and link properly."""
    for p in (PROMETHEUS_CFG_PATH, ALERT_RULES_PATH, BLACKBOX_CFG_PATH, ALERTMANAGER_CFG_PATH):
        assert p.exists(), f"Missing monitoring config: {p}"

    prom_cfg = yaml.safe_load(PROMETHEUS_CFG_PATH.read_text(encoding="utf-8"))
    rules_cfg = yaml.safe_load(ALERT_RULES_PATH.read_text(encoding="utf-8"))
    blackbox_cfg = yaml.safe_load(BLACKBOX_CFG_PATH.read_text(encoding="utf-8"))
    am_cfg = yaml.safe_load(ALERTMANAGER_CFG_PATH.read_text(encoding="utf-8"))

    # Prometheus alerting targets must NOT be empty
    alertmanagers = prom_cfg.get("alerting", {}).get("alertmanagers", [])
    assert len(alertmanagers) >= 1
    targets = []
    for am in alertmanagers:
        for sc in am.get("static_configs", []):
            targets.extend(sc.get("targets", []))
    assert "alertmanager:9093" in targets, f"Expected alertmanager:9093 in alertmanagers targets, got {targets}"

    # Rule files linkage
    assert "alert_rules.yml" in prom_cfg.get("rule_files", [])

    # Blackbox http_2xx module present
    assert "http_2xx" in blackbox_cfg.get("modules", {})

    # Alertmanager route, routes, inhibit_rules, and receivers
    route = am_cfg.get("route", {})
    assert route.get("receiver")
    assert len(route.get("routes", [])) >= 2
    assert len(am_cfg.get("inhibit_rules", [])) >= 1
    receivers = am_cfg.get("receivers", [])
    receiver_names = {r["name"] for r in receivers}
    assert {"critical-pager", "warning-webhook"}.issubset(receiver_names)

    # Rules groups present
    assert len(rules_cfg.get("groups", [])) >= 1


def test_prometheus_scrape_targets_match_compose_services():
    """Verify every scrape target maps to a real Compose service and redis:6379 is never scraped directly."""
    compose_data = yaml.safe_load(PROD_COMPOSE_PATH.read_text(encoding="utf-8"))
    compose_services = set(compose_data.get("services", {}).keys())

    # Required monitoring stack services (all pinned, no :latest)
    for required_svc in ("prometheus", "alertmanager", "redis-exporter", "postgres-exporter", "blackbox-exporter", "grafana"):
        assert required_svc in compose_services, f"Missing Compose monitoring service: {required_svc}"
        svc_img = compose_data["services"][required_svc]["image"]
        assert ":latest" not in svc_img

    prom_cfg = yaml.safe_load(PROMETHEUS_CFG_PATH.read_text(encoding="utf-8"))
    scrape_jobs = {j["job_name"]: j for j in prom_cfg.get("scrape_configs", [])}

    assert {"prometheus", "liteads", "redis", "postgres", "blackbox-http"}.issubset(scrape_jobs.keys())

    # Redis & Postgres must scrape exporters, NOT direct DB/Redis ports
    redis_targets = scrape_jobs["redis"]["static_configs"][0]["targets"]
    assert "redis-exporter:9121" in redis_targets
    assert "redis:6379" not in redis_targets

    pg_targets = scrape_jobs["postgres"]["static_configs"][0]["targets"]
    assert "postgres-exporter:9187" in pg_targets

    # Blackbox probe targets ad-server readiness and relabels through blackbox-exporter:9115
    bb_job = scrape_jobs["blackbox-http"]
    assert "http://ad-server:8000/health/ready" in bb_job["static_configs"][0]["targets"]
    relabels = bb_job.get("relabel_configs", [])
    assert any(r.get("replacement") == "blackbox-exporter:9115" for r in relabels)

    # All scrape target hosts exist in Compose or localhost
    for job in scrape_jobs.values():
        if job["job_name"] == "blackbox-http":
            continue
        for sc in job.get("static_configs", []):
            for t in sc.get("targets", []):
                host = t.split(":", 1)[0]
                assert host == "localhost" or host in compose_services, (
                    f"Scrape target '{t}' in job '{job['job_name']}' does not match any Compose service"
                )


def test_alert_rules_metrics_syntax_and_no_orphans():
    """Verify every alert rule in alert_rules.yml references real metrics and has valid PromQL syntax."""
    rules_cfg = yaml.safe_load(ALERT_RULES_PATH.read_text(encoding="utf-8"))
    prom_cfg = yaml.safe_load(PROMETHEUS_CFG_PATH.read_text(encoding="utf-8"))
    has_blackbox = any(j["job_name"] == "blackbox-http" for j in prom_cfg.get("scrape_configs", []))

    registered_metrics = _registered_prometheus_names()
    duration_re = re.compile(r"^\d+[smhd]$")

    all_rules = []
    for group in rules_cfg.get("groups", []):
        all_rules.extend(group.get("rules", []))

    assert len(all_rules) >= 10

    for rule in all_rules:
        name = rule["alert"]
        expr = rule["expr"]
        assert _check_balanced_delimiters(expr), f"Unbalanced PromQL delimiters in {name}: {expr}"
        assert duration_re.match(str(rule.get("for", ""))), f"Invalid 'for' duration in {name}"
        assert rule.get("labels", {}).get("severity") in ("critical", "warning")
        assert rule.get("annotations", {}).get("summary")
        assert rule.get("annotations", {}).get("runbook_url")

        # Remove quoted string literals before extracting metric names
        expr_no_strings = re.sub(r'"[^"]*"|\'[^\']*\'', "", expr)
        # Remove range durations like [5m], [10m]
        expr_clean = re.sub(r"\[\d+[smhd]\]", "", expr_no_strings)
        tokens = re.findall(r"\b([a-zA-Z_][a-zA-Z0-9_]*)\b", expr_clean)

        for tok in tokens:
            if tok in PROMQL_KEYWORDS_AND_LABELS:
                continue
            if tok == "probe_success":
                assert has_blackbox, f"probe_success referenced in {name} without blackbox-http scrape job"
                continue
            if tok in EXPORTER_AND_BUILTIN_METRICS:
                continue
            # Must be a real registered RivinityADS metric (checking base name for _total/_bucket/_count)
            base_tok = re.sub(r"_(total|bucket|count|sum)$", "", tok)
            assert tok in registered_metrics or base_tok in registered_metrics, (
                f"Orphan/unregistered metric '{tok}' referenced in alert '{name}'"
            )


def test_no_hardcoded_secrets_or_real_webhooks_in_monitoring_configs():
    """Verify zero real Slack/PagerDuty/Discord URLs, tokens, or plaintext passwords exist in configs."""
    forbidden_patterns = (
        r"hooks\.slack\.com",
        r"events\.pagerduty\.com",
        r"discord\.com/api/webhooks",
        r"xox[baprs]-",
        r"password\s*:\s*['\"]?(?!\$\{)[a-zA-Z0-9]",
    )
    for p in (PROMETHEUS_CFG_PATH, ALERT_RULES_PATH, BLACKBOX_CFG_PATH, ALERTMANAGER_CFG_PATH):
        text = p.read_text(encoding="utf-8")
        for pat in forbidden_patterns:
            assert not re.search(pat, text, flags=re.IGNORECASE), (
                f"Potential hardcoded secret/webhook matching '{pat}' found in {p.name}"
            )


@pytest.mark.asyncio
async def test_worker_heartbeats_conversion_and_ledger_metrics_emitted():
    """Verify worker heartbeat gauge, Redis sync, conversion counter, and ledger counter work."""
    now_ts = time.time()
    for idx, wtype in enumerate(WORKER_HEARTBEAT_TYPES):
        record_worker_heartbeat(wtype, now_ts + idx)
        val = WORKER_LAST_HEARTBEAT_TIMESTAMP.labels(worker_type=wtype)._value.get()
        assert val == pytest.approx(now_ts + idx)

    # Test publish + Redis sync roundtrip via mocked redis_client
    fake_store: dict[str, str] = {}

    async def fake_set(key: str, value: str, ttl: int | None = None, **kwargs):
        fake_store[key] = value
        return True

    async def fake_get(key: str):
        return fake_store.get(key)

    with patch("liteads.common.cache.redis_client._connected", True), \
         patch("liteads.common.cache.redis_client.set", side_effect=fake_set), \
         patch("liteads.common.cache.redis_client.get", side_effect=fake_get):
        await publish_worker_heartbeat("optimization", 1700000123.0)
        assert fake_store["worker:heartbeat:optimization"] == "1700000123.0"

        WORKER_LAST_HEARTBEAT_TIMESTAMP.labels(worker_type="optimization").set(0.0)
        synced = await sync_worker_heartbeats_from_redis()
        assert synced["optimization"] == pytest.approx(1700000123.0)
        assert WORKER_LAST_HEARTBEAT_TIMESTAMP.labels(worker_type="optimization")._value.get() == pytest.approx(1700000123.0)

        # Scrape /metrics endpoint and confirm Prometheus text includes heartbeat & registered metrics
        resp = await metrics_endpoint()
        assert resp.status_code == 200
        body = resp.body.decode("utf-8")
        assert 'liteads_worker_last_heartbeat_timestamp{worker_type="optimization"}' in body

    # Test conversion & ledger discrepancy counters
    before_conv = AD_CONVERSIONS_TOTAL.labels(campaign_id="999", creative_id="888")._value.get()
    record_conversion(999, 888)
    after_conv = AD_CONVERSIONS_TOTAL.labels(campaign_id="999", creative_id="888")._value.get()
    assert after_conv == before_conv + 1

    before_ledger = LEDGER_UNBALANCED_TRANSACTIONS_TOTAL._value.get()
    record_ledger_discrepancy(2)
    after_ledger = LEDGER_UNBALANCED_TRANSACTIONS_TOTAL._value.get()
    assert after_ledger == before_ledger + 2


def _resolve_posix_sh_and_env() -> tuple[str, dict[str, str]]:
    """Locate a POSIX sh binary with awk on Linux CI or Windows Git Bash."""
    env = os.environ.copy()
    sh_bin = shutil.which("sh")
    awk_bin = shutil.which("awk")
    if not (sh_bin and awk_bin):
        git_usr_bin = Path(r"C:\Program Files\Git\usr\bin")
        if (git_usr_bin / "sh.exe").exists() and (git_usr_bin / "awk.exe").exists():
            sh_bin = str(git_usr_bin / "sh.exe")
            env["PATH"] = f"{git_usr_bin};{env.get('PATH', '')}"
    assert sh_bin, "POSIX sh with awk is required to verify Alertmanager entrypoint script"
    return sh_bin, env


def test_nginx_prod_denies_public_metrics_before_catchall_proxy():
    """Verify nginx.prod.conf blocks /metrics and /metrics/ before catch-all proxy while preserving health probes."""
    nginx_conf = NGINX_PROD_CONF_PATH.read_text(encoding="utf-8")

    metrics_exact = re.search(r"location\s*=\s*/metrics\s*\{([^}]*)\}", nginx_conf, flags=re.DOTALL)
    metrics_prefix = re.search(r"location\s*\^~\s*/metrics/\s*\{([^}]*)\}", nginx_conf, flags=re.DOTALL)
    assert metrics_exact is not None, "nginx.prod.conf must define `location = /metrics`"
    assert metrics_prefix is not None, "nginx.prod.conf must define `location ^~ /metrics/`"

    for name, block in (("location = /metrics", metrics_exact), ("location ^~ /metrics/", metrics_prefix)):
        body = block.group(1)
        assert "deny all;" in body, f"{name} must include `deny all;`"
        assert "return 403;" in body, f"{name} must return 403"
        assert "proxy_pass" not in body, f"{name} must never proxy /metrics externally"

    catchall = re.search(r"location\s+/\s*\{\s*proxy_pass\s+http://ad_servers;", nginx_conf, flags=re.DOTALL)
    assert catchall is not None, "Expected catch-all `location /` proxy in nginx.prod.conf"
    assert metrics_exact.start() < catchall.start()
    assert metrics_prefix.start() < catchall.start()

    # Ensure health probes remain routable
    for probe_path in ("/health", "/health/ready", "/ping"):
        probe_block = re.search(
            rf"location\s*=\s*{re.escape(probe_path)}\s*\{{([^}}]*)\}}",
            nginx_conf,
            flags=re.DOTALL,
        )
        assert probe_block is not None, f"Missing {probe_path} location in nginx.prod.conf"
        assert f"proxy_pass http://ad_servers{probe_path};" in probe_block.group(1)


def test_compose_prod_monitoring_fail_closed_and_no_public_ports():
    """Verify docker-compose.prod.yml monitoring services fail closed on webhook env vars and expose no host ports."""
    compose_data = yaml.safe_load(PROD_COMPOSE_PATH.read_text(encoding="utf-8"))
    services = compose_data["services"]

    for svc_name in ("prometheus", "alertmanager", "redis-exporter", "postgres-exporter", "blackbox-exporter", "grafana"):
        assert "ports" not in services[svc_name], f"Monitoring service '{svc_name}' must not publish host ports"

    am_svc = services["alertmanager"]
    am_env = "\n".join(str(x) for x in am_svc.get("environment", []))
    assert "ALERTMANAGER_CRITICAL_WEBHOOK_URL=${ALERTMANAGER_CRITICAL_WEBHOOK_URL:?" in am_env
    assert "ALERTMANAGER_WARNING_WEBHOOK_URL=${ALERTMANAGER_WARNING_WEBHOOK_URL:?" in am_env
    assert ":-http://alertmanager-webhook.invalid" not in am_env

    raw_script = am_svc["entrypoint"][2]
    assert "sed " not in raw_script, "Alertmanager entrypoint must not use sed (unsafe for &/|/\\ in URLs)"
    assert "sub(" not in raw_script and "gsub(" not in raw_script, "Must use literal slicing, not awk sub/gsub"
    assert "amtool check-config /tmp/alertmanager.yml" in raw_script


def test_alertmanager_entrypoint_literal_substitution_and_fail_closed_validation(tmp_path: Path):
    """Execute the extracted Alertmanager sh/awk entrypoint logic against tricky valid & invalid URLs."""
    compose_data = yaml.safe_load(PROD_COMPOSE_PATH.read_text(encoding="utf-8"))
    raw_script = compose_data["services"]["alertmanager"]["entrypoint"][2]
    unescaped_script = raw_script.replace("$$", "$")

    # Extract pre-amtool rendering/validation section from the actual Compose entrypoint
    assert "if [ -x /bin/amtool ]" in unescaped_script
    render_script = unescaped_script.split("if [ -x /bin/amtool ]")[0]

    out_cfg = tmp_path / "alertmanager.yml"
    render_script = render_script.replace(
        "/etc/alertmanager/alertmanager.yml", ALERTMANAGER_CFG_PATH.as_posix()
    ).replace("/tmp/alertmanager.yml", out_cfg.as_posix())

    sh_bin, base_env = _resolve_posix_sh_and_env()

    # 1. Valid tricky URLs containing &, ?, =, |, \, %20, / must be preserved verbatim
    tricky_critical = r"https://hooks.example.com/services/T00/B00/abc?foo=1&bar=2&baz=3|pipe\slash%20end"
    tricky_warning = "https://ops.example.com:8443/webhook?token=a&b=c%20d#ops"
    env_ok = base_env.copy()
    env_ok["ALERTMANAGER_CRITICAL_WEBHOOK_URL"] = tricky_critical
    env_ok["ALERTMANAGER_WARNING_WEBHOOK_URL"] = tricky_warning

    proc_ok = subprocess.run([sh_bin, "-c", render_script], env=env_ok, capture_output=True, text=True)
    assert proc_ok.returncode == 0, f"Valid tricky URLs failed: {proc_ok.stderr}"

    rendered = yaml.safe_load(out_cfg.read_text(encoding="utf-8"))
    receivers = {r["name"]: r["webhook_configs"][0]["url"] for r in rendered["receivers"]}
    assert receivers["critical-pager"] == tricky_critical
    assert receivers["warning-webhook"] == tricky_warning

    # 2. Invalid/placeholder/injection URLs must fail closed without leaking the URL value
    invalid_cases = [
        "",
        "ftp://hooks.example.com/alert",
        "http://alertmanager-webhook.invalid/critical",
        "https://hooks.INVALID:8443/notify",
        "https://hooks.example.com/with space",
        "https://hooks.example.com/a\nurl: evil",
        "https://hooks.example.com/a'b",
        'https://hooks.example.com/a"b',
        "https:///missing-host",
    ]
    for bad_url in invalid_cases:
        for var_name in ("ALERTMANAGER_CRITICAL_WEBHOOK_URL", "ALERTMANAGER_WARNING_WEBHOOK_URL"):
            env_bad = env_ok.copy()
            env_bad[var_name] = bad_url
            proc_bad = subprocess.run([sh_bin, "-c", render_script], env=env_bad, capture_output=True, text=True)
            assert proc_bad.returncode != 0, f"Expected failure for {var_name}={bad_url!r}"
            assert var_name in proc_bad.stderr, f"Expected {var_name} named in error: {proc_bad.stderr!r}"
            if bad_url:
                assert bad_url not in proc_bad.stdout and bad_url not in proc_bad.stderr, (
                    f"Sensitive URL value leaked in output for {var_name}"
                )

