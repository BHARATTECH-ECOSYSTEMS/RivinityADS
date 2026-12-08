# Runbook 02: Emergency Rollback

## Objective
Procedures for rapidly rolling back code and database changes in the event of severe production regressions, elevated 5xx error rates, or data integrity anomalies.

---

## 1. When to Trigger a Rollback
Trigger an immediate rollback if any of the following occur within 30 minutes of deployment:
1. **HTTP 5xx Error Rate > 1%** sustained over 3 consecutive minutes (`AdServerElevatedErrorRate`).
2. **Ad Serving Latency p95 > 500ms** sustained over 5 minutes (`AdServerP95LatencyHigh`).
3. **Database Connection Saturation > 85%** or unrecoverable lock contention.
4. **Financial Invariant Failure:** Discrepancy between advertiser wallet balance and ledger entries detected.
5. **Critical Feature Regression:** Advertisers unable to fund wallets or tracking links returning signature failures.

---

## 2. DB Migration Downgrade Safety (Expand / Contract Model)
Database migrations must follow the **Expand / Contract pattern**:
- **Expand Phase (Current Release):** New nullable columns, new tables, or new views are added. Old code continues reading old columns.
- **Contract Phase (Subsequent Release):** Old columns are deprecated and removed only after all old code is replaced and verified.

### Safe Downgrade Guidelines
1. **Never drop a column** in a migration if a rollback may require the old code to read that column.
2. If the current release migration only *expanded* the schema (added nullable columns or new tables), **do NOT downgrade the database schema** during code rollback unless strictly necessary. Old code will simply ignore the new columns.
3. If an explicit downgrade is mandated:
   ```bash
   # Check current migration revision
   docker compose --env-file .env.prod -f backend/docker-compose.prod.yml run --rm migration alembic current

   # Step back by 1 revision
   docker compose --env-file .env.prod -f backend/docker-compose.prod.yml run --rm migration alembic downgrade -1
   ```

---

## 3. Container & Image Rollback
1. **Identify Previous Stable Immutable Image Digest:**
   Check the release deployment log and CI build-tied SBOM provenance (`provenance-<previous-sha>.json`) for the previous stable release commit SHA and its immutable container digest (`<registry>/<repository>@sha256:<64-hex-digest>`).
2. **Validate, Pull, and Re-Deploy by Immutable Digest (`--no-build`):**
   `backend/docker-compose.prod.yml` requires `BACKEND_IMAGE` across `migration`, `ad-server`, `webhook-worker`, `optimization-worker`, `notification-worker`, and `digest-worker` with zero mutable defaults and zero host `build:` blocks. Update `BACKEND_IMAGE` in `.env.prod` (or export it explicitly), validate the digest contract, pull from your registry, and deploy `--no-build`:
   ```bash
   export BACKEND_IMAGE=<registry>/<repository>@sha256:<previous-64-hex-digest>
   python backend/scripts/validate_prod_image_contract.py
   docker compose --env-file .env.prod -f backend/docker-compose.prod.yml config --quiet
   docker compose --env-file .env.prod -f backend/docker-compose.prod.yml pull ad-server webhook-worker optimization-worker notification-worker digest-worker
   docker compose --env-file .env.prod -f backend/docker-compose.prod.yml up -d --no-deps --no-build ad-server webhook-worker optimization-worker notification-worker digest-worker
   ```
3. **Unavailable Digest Policy (No Production-Host Rebuild Fallback):**
   Production hosts MUST NOT rebuild images locally during rollback. Because CI does not yet push images to a container registry automatically, retain verified release digests in your external artifact registry prior to cutover. If the known-good prior `@sha256:` digest is not cached locally and cannot be pulled from the registry, **halt and escalate** to release engineering to restore registry access or promote the verified artifact cleanly—never bypass the digest contract on the production host.
4. **Reload Reverse Proxy Cache:**
   ```bash
   docker compose --env-file .env.prod -f backend/docker-compose.prod.yml exec nginx nginx -s reload
   ```

---

## 4. Post-Rollback Validation
1. Verify system health and error rates return to baseline:
   ```bash
   curl -f -s https://ads.bharattech.com/health/ready
   ```
2. Verify outbox queue processing resumes without errors:
   ```bash
   curl -s https://ads.bharattech.com/health/outbox | jq .
   ```
3. Convene an immediate incident debrief to analyze root cause before attempting redeployment.

