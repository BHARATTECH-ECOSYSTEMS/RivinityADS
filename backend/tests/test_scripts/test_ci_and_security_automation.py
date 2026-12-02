"""
Prompt 6 (`P1-04`, `P1-05`, `P2-02`) Verification Tests:
CI Coverage Inventory, Workflow Integrity, Action SHA Pinning & Security Automation.
"""

from pathlib import Path
import re
import yaml


REPO_ROOT = Path(__file__).resolve().parent.parent.parent.parent
WORKFLOWS_DIR = REPO_ROOT / ".github" / "workflows"
CI_WORKFLOW_PATH = WORKFLOWS_DIR / "ci.yml"
CODEQL_WORKFLOW_PATH = WORKFLOWS_DIR / "codeql.yml"
SECURITY_SBOM_WORKFLOW_PATH = WORKFLOWS_DIR / "security-scan-and-sbom.yml"
DEPENDABOT_PATH = REPO_ROOT / ".github" / "dependabot.yml"
INVENTORY_DOC_PATH = REPO_ROOT / "docs" / "testing" / "ci_test_inventory.md"
BACKEND_TESTS_DIR = REPO_ROOT / "backend" / "tests"
FRONTEND_E2E_DIR = REPO_ROOT / "frontend" / "e2e"

REQUIRED_CI_JOB_NAMES = {
    "Backend Quality & Regression Gates",
    "Frontend Typecheck, Build & Unit Tests",
    "PostgreSQL Concurrency & Ledger Integration",
    "Playwright Real-Browser E2E Security Quality Gate",
}


def _load_yaml(path: Path) -> dict:
    assert path.exists(), f"Expected YAML file does not exist: {path}"
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    assert isinstance(data, dict), f"Failed to parse YAML mapping from {path}"
    return data


def _extract_triggers(workflow_data: dict) -> dict:
    # PyYAML parses unquoted `on:` as boolean True unless quoted.
    triggers = workflow_data.get("on")
    if triggers is None:
        triggers = workflow_data.get(True)
    assert isinstance(triggers, dict), "Workflow missing `on:` trigger mapping"
    return triggers


def test_all_github_workflows_and_dependabot_parse_cleanly():
    """All GitHub Actions workflows and Dependabot configuration must parse cleanly."""
    for path in (
        CI_WORKFLOW_PATH,
        CODEQL_WORKFLOW_PATH,
        SECURITY_SBOM_WORKFLOW_PATH,
        DEPENDABOT_PATH,
    ):
        _load_yaml(path)


def test_ci_test_inventory_covers_every_backend_and_e2e_file():
    """Every `.py` under `backend/tests/` and `.spec.ts` under `frontend/e2e/` must be documented in `ci_test_inventory.md`."""
    assert INVENTORY_DOC_PATH.exists(), f"Missing inventory document: {INVENTORY_DOC_PATH}"
    inv_text = INVENTORY_DOC_PATH.read_text(encoding="utf-8")

    # 1. Verify zero omissions across backend/tests and frontend/e2e
    backend_files = sorted(
        p.relative_to(REPO_ROOT).as_posix()
        for p in BACKEND_TESTS_DIR.rglob("*.py")
    )
    e2e_files = sorted(
        p.relative_to(REPO_ROOT).as_posix()
        for p in FRONTEND_E2E_DIR.glob("*.spec.ts")
    )
    assert len(backend_files) >= 140
    assert len(e2e_files) >= 3

    missing = [rel for rel in (*backend_files, *e2e_files) if rel not in inv_text]
    assert not missing, f"Files missing from ci_test_inventory.md: {missing}"

    # 2. Extract section 2 (`unit-regression-ci`) and section 5 (`external-or-manual`)
    sec2_match = re.search(
        r"## 2\. `unit-regression-ci`.*?(?=## 3\.)", inv_text, flags=re.DOTALL
    )
    sec5_match = re.search(
        r"## 5\. `external-or-manual`.*?(?=## 6\.)", inv_text, flags=re.DOTALL
    )
    assert sec2_match is not None, "Missing Section 2 in ci_test_inventory.md"
    assert sec5_match is not None, "Missing Section 5 in ci_test_inventory.md"

    unit_ci_paths = re.findall(r"`(backend/tests/[^`]+test_[^`]+\.py)`", sec2_match.group(0))
    external_paths = re.findall(
        r"^\|\s*`(backend/tests/[^`]+test_[^`]+\.py)`\s*\|",
        sec5_match.group(0),
        flags=re.MULTILINE,
    )
    assert len(external_paths) == 37, f"Expected 37 external-or-manual backend files, found {len(external_paths)}"

    assert len(unit_ci_paths) >= 100, f"Expected expanded CI suite >=100, found {len(unit_ci_paths)}"
    overlap = set(unit_ci_paths) & set(external_paths)
    assert not overlap, f"Paths listed in both unit-regression-ci and external-or-manual: {overlap}"

    # 3. Verify every unit-regression-ci test file is executed inside `.github/workflows/ci.yml`
    ci_text = CI_WORKFLOW_PATH.read_text(encoding="utf-8")
    not_in_ci = [p for p in unit_ci_paths if p not in ci_text]
    assert not not_in_ci, f"unit-regression-ci tests missing from ci.yml: {not_in_ci}"


def test_ci_workflow_preserves_required_job_names_and_expansions():
    """ci.yml must preserve the 4 required status-check job names and include full Prompt 6 checks."""
    ci_data = _load_yaml(CI_WORKFLOW_PATH)
    jobs = ci_data.get("jobs", {})
    actual_job_names = {cfg.get("name") for cfg in jobs.values() if isinstance(cfg, dict)}
    assert REQUIRED_CI_JOB_NAMES.issubset(actual_job_names), (
        f"Missing required job names: {REQUIRED_CI_JOB_NAMES - actual_job_names}"
    )

    ci_text = CI_WORKFLOW_PATH.read_text(encoding="utf-8")
    backend_job = jobs["backend-quality"]
    backend_steps_text = "\n".join(str(step.get("run", "")) for step in backend_job["steps"])
    assert "--cov=liteads" in backend_steps_text
    assert "validate_alert_rules.py" in backend_steps_text
    assert "promtool" in backend_steps_text
    assert "amtool" in backend_steps_text
    assert "docker compose" in backend_steps_text
    for expected_suite in (
        "backend/tests/test_scripts/test_backup_restore.py",
        "backend/tests/test_scripts/test_docs_and_compose_consistency.py",
        "backend/tests/test_scripts/test_monitoring_and_alerts.py",
        "backend/tests/test_scripts/test_ci_and_security_automation.py",
        "backend/tests/test_ad_server/test_prompt2_optimization_and_laya_contract.py",
    ):
        assert expected_suite in backend_steps_text, f"Missing regression suite in backend-quality: {expected_suite}"

    pg_job = jobs["postgres-integration"]
    pg_steps_text = "\n".join(str(step.get("run", "")) for step in pg_job["steps"])
    assert "postgresql-client" in pg_steps_text
    assert "verify_postgres_phase11_concurrency.py" in pg_steps_text
    assert "test_phase5_postgres_concurrency.py" in pg_steps_text
    assert "test_backup_restore.py" in pg_steps_text
    assert "TEST_DATABASE_URL" in str(pg_job.get("env", {})) or "TEST_DATABASE_URL" in ci_text


def test_dependabot_config_covers_required_ecosystems():
    """Dependabot must monitor github-actions (`/`), pip (`/backend`), and npm (`/frontend`)."""
    data = _load_yaml(DEPENDABOT_PATH)
    assert data.get("version") == 2
    updates = data.get("updates", [])
    pairs = {(u.get("package-ecosystem"), u.get("directory")) for u in updates}
    assert ("github-actions", "/") in pairs
    assert ("pip", "/backend") in pairs
    assert ("npm", "/frontend") in pairs


def test_codeql_workflow_covers_python_and_javascript():
    """CodeQL SAST workflow must scan both python and javascript-typescript on schedule & PRs."""
    data = _load_yaml(CODEQL_WORKFLOW_PATH)
    triggers = _extract_triggers(data)
    assert "push" in triggers and "pull_request" in triggers and "schedule" in triggers

    raw = CODEQL_WORKFLOW_PATH.read_text(encoding="utf-8")
    assert "python" in raw
    assert "javascript-typescript" in raw


def test_security_scan_and_sbom_workflow_configured_properly():
    """Security workflow must run Trivy FS/image scans and generate commit-SHA CycloneDX SBOMs."""
    data = _load_yaml(SECURITY_SBOM_WORKFLOW_PATH)
    raw = SECURITY_SBOM_WORKFLOW_PATH.read_text(encoding="utf-8")
    assert "aquasecurity/trivy-action" in raw
    assert "anchore/sbom-action" in raw
    assert "${{ github.sha }}" in raw
    assert "cyclonedx-json" in raw
    assert "CRITICAL,HIGH" in raw
    assert "upload-sarif" in raw
    assert "upload-artifact" in raw

    upload_steps = [
        step
        for job_cfg in data.get("jobs", {}).values()
        for step in job_cfg.get("steps", [])
        if "github/codeql-action/upload-sarif" in str(step.get("uses", ""))
    ]
    assert len(upload_steps) == 2
    categories = set()
    for step in upload_steps:
        with_cfg = step.get("with", {})
        sarif_file = str(with_cfg.get("sarif_file", "")).strip()
        category = str(with_cfg.get("category", "")).strip()
        assert sarif_file.endswith(".sarif") and "*" not in sarif_file and "/" not in sarif_file
        assert category, f"Missing SARIF category in step: {step.get('name')}"
        assert category not in categories, f"Duplicate SARIF category '{category}'"
        categories.add(category)
        # Never use bare `if: always()` on SARIF uploads (would fail on missing SARIF when scan didn't run).
        if_expr = str(step.get("if", "")).strip()
        assert if_expr and "always()" not in if_expr, (
            f"SARIF upload step '{step.get('name')}' must be guarded by scan outcome & file existence, not always()"
        )
    assert categories == {"trivy-fs", "trivy-image"}


def _eval_github_if_expr(
    expr: str | None,
    *,
    job_failed: bool,
    cancelled: bool,
    step_outcomes: dict[str, str],
    step_outputs: dict[str, dict[str, str]],
    non_empty_files: set[str],
) -> bool:
    """Evaluate a GitHub Actions step `if:` expression against simulated job state."""
    if not expr:
        # GitHub Actions default condition when `if:` is omitted is `success()`.
        return (not cancelled) and (not job_failed)

    raw = str(expr).strip()
    if raw.startswith("${{") and raw.endswith("}}"):
        raw = raw[3:-2].strip()

    def _resolve_token(expr_src: str) -> str:
        s = expr_src
        s = re.sub(r"\balways\(\)", "True", s)
        s = re.sub(r"\bcancelled\(\)", repr(cancelled), s)
        s = re.sub(r"\bsuccess\(\)", repr((not cancelled) and (not job_failed)), s)
        s = re.sub(r"\bfailure\(\)", repr((not cancelled) and job_failed), s)

        def _hash_files_sub(m: re.Match) -> str:
            target = m.group(1)
            return repr("deadbeef" if target in non_empty_files else "")

        s = re.sub(r"hashFiles\('([^']+)'\)", _hash_files_sub, s)

        def _outcome_sub(m: re.Match) -> str:
            return repr(step_outcomes.get(m.group(1), ""))

        s = re.sub(r"steps\.([A-Za-z0-9_-]+)\.outcome", _outcome_sub, s)

        def _output_sub(m: re.Match) -> str:
            return repr(step_outputs.get(m.group(1), {}).get(m.group(2), ""))

        s = re.sub(r"steps\.([A-Za-z0-9_-]+)\.outputs\.([A-Za-z0-9_-]+)", _output_sub, s)

        # Convert GitHub Actions boolean operators (`&&`, `||`, `!`) to Python safely outside string literals.
        out: list[str] = []
        i = 0
        in_sq = False
        while i < len(s):
            ch = s[i]
            if ch == "'":
                in_sq = not in_sq
                out.append(ch)
                i += 1
                continue
            if not in_sq:
                if s[i : i + 2] == "&&":
                    out.append(" and ")
                    i += 2
                    continue
                if s[i : i + 2] == "||":
                    out.append(" or ")
                    i += 2
                    continue
                if ch == "!" and (i + 1 >= len(s) or s[i + 1] != "="):
                    out.append(" not ")
                    i += 1
                    continue
            out.append(ch)
            i += 1
        return "".join(out)

    py_expr = _resolve_token(raw)
    return bool(eval(py_expr, {"__builtins__": {}}, {}))


def _simulate_security_workflow(
    *,
    commit_sha: str = "abc123def456",
    frontend_build_passes: bool = True,
    image_build_passes: bool = True,
    fs_scan_passes: bool = True,
    fs_writes_sarif: bool = True,
    image_scan_passes: bool = True,
    image_writes_sarif: bool = True,
) -> dict:
    """Parse `.github/workflows/security-scan-and-sbom.yml` and simulate execution."""
    data = _load_yaml(SECURITY_SBOM_WORKFLOW_PATH)
    job = data["jobs"]["trivy-and-sbom"]
    steps = job["steps"]

    step_outcomes: dict[str, str] = {}
    step_outputs: dict[str, dict[str, str]] = {}
    executed_steps: list[str] = []
    skipped_steps: list[str] = []
    uploaded_sarifs: list[str] = []
    uploaded_artifacts: list[str] = []
    non_empty_files: set[str] = set()
    job_failed = False

    def _classify(outcome: str) -> str:
        if outcome == "success":
            return "scan passed"
        if outcome == "failure":
            return "scan failed"
        return "scan not run"

    for step in steps:
        sid = step.get("id")
        assert sid, f"Every step in trivy-and-sbom must define an explicit id: {step.get('name')}"
        should_run = _eval_github_if_expr(
            step.get("if"),
            job_failed=job_failed,
            cancelled=False,
            step_outcomes=step_outcomes,
            step_outputs=step_outputs,
            non_empty_files=non_empty_files,
        )
        if not should_run:
            step_outcomes[sid] = "skipped"
            skipped_steps.append(sid)
            continue

        executed_steps.append(sid)
        outcome = "success"

        if sid == "build_frontend":
            if not frontend_build_passes:
                outcome = "failure"
        elif sid == "build_backend_image":
            if not image_build_passes:
                outcome = "failure"
        elif sid == "trivy_fs_scan":
            if fs_writes_sarif:
                non_empty_files.add("trivy-fs.sarif")
            if not fs_scan_passes:
                outcome = "failure"
        elif sid == "trivy_fs_sarif_check":
            step_outputs[sid] = {"exists": "true" if "trivy-fs.sarif" in non_empty_files else "false"}
        elif sid == "upload_trivy_fs_sarif":
            sarif = step["with"]["sarif_file"]
            assert sarif in non_empty_files, f"Attempted SARIF upload for missing file: {sarif}"
            uploaded_sarifs.append(sarif)
        elif sid == "trivy_image_scan":
            if image_writes_sarif:
                non_empty_files.add("trivy-image.sarif")
            if not image_scan_passes:
                outcome = "failure"
        elif sid == "trivy_image_sarif_check":
            step_outputs[sid] = {"exists": "true" if "trivy-image.sarif" in non_empty_files else "false"}
        elif sid == "upload_trivy_image_sarif":
            sarif = step["with"]["sarif_file"]
            assert sarif in non_empty_files, f"Attempted SARIF upload for missing file: {sarif}"
            uploaded_sarifs.append(sarif)
        elif sid == "sbom_backend_image":
            non_empty_files.add(f"sbom-backend-{commit_sha}.cyclonedx.json")
        elif sid == "sbom_frontend":
            non_empty_files.add(f"sbom-frontend-{commit_sha}.cyclonedx.json")
        elif sid == "record_sbom_provenance":
            backend_sbom = f"sbom-backend-{commit_sha}.cyclonedx.json"
            frontend_sbom = f"sbom-frontend-{commit_sha}.cyclonedx.json"
            assert backend_sbom in non_empty_files, f"Missing {backend_sbom} when recording provenance"
            assert frontend_sbom in non_empty_files, f"Missing {frontend_sbom} when recording provenance"
            non_empty_files.add(f"artifacts/sbom/{backend_sbom}")
            non_empty_files.add(f"artifacts/sbom/{frontend_sbom}")
            non_empty_files.add(f"artifacts/sbom/provenance-{commit_sha}.json")
        elif sid == "upload_sbom_artifacts":
            artifact_name = step["with"]["name"].replace("${{ github.sha }}", commit_sha)
            assert f"artifacts/sbom/provenance-{commit_sha}.json" in non_empty_files
            uploaded_artifacts.append(artifact_name)
        elif sid == "security_summary":
            step_outputs[sid] = {
                "fs_scan_state": _classify(step_outcomes.get("trivy_fs_scan", "skipped")),
                "image_scan_state": _classify(step_outcomes.get("trivy_image_scan", "skipped")),
            }

        step_outcomes[sid] = outcome
        if outcome == "failure":
            job_failed = True

    return {
        "job_outcome": "failure" if job_failed else "success",
        "step_outcomes": step_outcomes,
        "step_outputs": step_outputs,
        "executed_steps": executed_steps,
        "skipped_steps": skipped_steps,
        "uploaded_sarifs": uploaded_sarifs,
        "uploaded_artifacts": uploaded_artifacts,
        "non_empty_files": non_empty_files,
    }


def test_security_workflow_truth_table_all_5_cases():
    """Verify truthful failure handling, SARIF gating, scan separation, and SBOM provenance across 5 matrix cases."""
    sha = "c158e555fa36cc66ebbd26428588b15d2a753886"

    # Case 1 & Case 5: Full success — both scans pass, both SARIFs upload, commit-SHA SBOM & provenance upload.
    case1 = _simulate_security_workflow(commit_sha=sha)
    assert case1["job_outcome"] == "success"
    assert case1["uploaded_sarifs"] == ["trivy-fs.sarif", "trivy-image.sarif"]
    assert case1["uploaded_artifacts"] == [f"cyclonedx-sbom-{sha}"]
    assert f"artifacts/sbom/sbom-backend-{sha}.cyclonedx.json" in case1["non_empty_files"]
    assert f"artifacts/sbom/sbom-frontend-{sha}.cyclonedx.json" in case1["non_empty_files"]
    assert f"artifacts/sbom/provenance-{sha}.json" in case1["non_empty_files"]
    assert case1["step_outputs"]["security_summary"] == {
        "fs_scan_state": "scan passed",
        "image_scan_state": "scan passed",
    }

    # Case 2: Frontend build fails — neither scan runs, SARIF uploads & SBOM steps skip cleanly, job fails.
    case2 = _simulate_security_workflow(commit_sha=sha, frontend_build_passes=False)
    assert case2["job_outcome"] == "failure"
    assert case2["uploaded_sarifs"] == []
    assert case2["uploaded_artifacts"] == []
    for skipped_id in (
        "trivy_fs_scan",
        "upload_trivy_fs_sarif",
        "build_backend_image",
        "trivy_image_scan",
        "upload_trivy_image_sarif",
        "sbom_backend_image",
        "sbom_frontend",
        "record_sbom_provenance",
        "upload_sbom_artifacts",
    ):
        assert case2["step_outcomes"][skipped_id] == "skipped"
    assert case2["step_outputs"]["security_summary"] == {
        "fs_scan_state": "scan not run",
        "image_scan_state": "scan not run",
    }

    # Case 3: Filesystem scan fails after writing trivy-fs.sarif — SARIF uploads cleanly, job stays failed.
    case3 = _simulate_security_workflow(commit_sha=sha, fs_scan_passes=False, fs_writes_sarif=True)
    assert case3["job_outcome"] == "failure"
    assert "trivy-fs.sarif" in case3["uploaded_sarifs"]
    assert case3["step_outcomes"]["trivy_fs_scan"] == "failure"
    assert case3["step_outcomes"]["upload_trivy_fs_sarif"] == "success"
    assert case3["step_outputs"]["security_summary"]["fs_scan_state"] == "scan failed"
    assert case3["step_outputs"]["security_summary"]["image_scan_state"] == "scan passed"

    # Case 3b: Filesystem scan fails BEFORE writing SARIF — upload skips cleanly, job stays failed.
    case3b = _simulate_security_workflow(commit_sha=sha, fs_scan_passes=False, fs_writes_sarif=False)
    assert case3b["job_outcome"] == "failure"
    assert "trivy-fs.sarif" not in case3b["uploaded_sarifs"]
    assert case3b["step_outcomes"]["upload_trivy_fs_sarif"] == "skipped"
    assert case3b["step_outputs"]["security_summary"]["fs_scan_state"] == "scan failed"

    # Case 4: Container image build fails after FS scan passes — FS SARIF uploads, image SARIF & SBOM skip, job fails.
    case4 = _simulate_security_workflow(commit_sha=sha, image_build_passes=False)
    assert case4["job_outcome"] == "failure"
    assert case4["uploaded_sarifs"] == ["trivy-fs.sarif"]
    assert case4["uploaded_artifacts"] == []
    assert case4["step_outcomes"]["upload_trivy_fs_sarif"] == "success"
    for skipped_id in (
        "trivy_image_scan",
        "upload_trivy_image_sarif",
        "sbom_backend_image",
        "record_sbom_provenance",
        "upload_sbom_artifacts",
    ):
        assert case4["step_outcomes"][skipped_id] == "skipped"
    assert case4["step_outputs"]["security_summary"] == {
        "fs_scan_state": "scan passed",
        "image_scan_state": "scan not run",
    }


def test_all_workflow_actions_pinned_to_40_char_hex_sha():
    """Every `uses:` action in `.github/workflows/*.yml` must be pinned to an immutable 40-char commit SHA."""
    sha_pattern = re.compile(r"^[^@\s]+@[0-9a-f]{40}$")
    for wf_path in sorted(WORKFLOWS_DIR.glob("*.yml")):
        data = _load_yaml(wf_path)
        for job_id, job_cfg in data.get("jobs", {}).items():
            for idx, step in enumerate(job_cfg.get("steps", [])):
                if "uses" in step:
                    uses_val = str(step["uses"]).strip()
                    assert sha_pattern.match(uses_val), (
                        f"{wf_path.name} job '{job_id}' step {idx} uses unpinned action '{uses_val}'"
                    )
