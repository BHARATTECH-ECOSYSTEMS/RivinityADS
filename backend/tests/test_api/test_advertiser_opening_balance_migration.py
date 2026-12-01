"""
Phase 1 (P0): Disposable PostgreSQL 15 verification suite for advertiser opening-balance migration (z5a6b7c8d9e0).

Verifies:
1. Unique non-colliding revision ID (`z5a6b7c8d9e0`, revising `x3y4z5a6b7c8`) and absence of `y4z5a6b7c8d9`.
2. All 8 mandatory wallet/ledger drift and chunking cases on real PostgreSQL 15:
   - Case 1: 0 transactions, positive balance (10000.0000 / init_db.sql Demo Advertiser)
   - Case 2: 0 transactions, negative balance (-250.5000)
   - Case 3: 0 transactions, zero balance (0.0000) -> 0 rows inserted
   - Case 4: Existing transactions with exact balance -> 0 rows inserted
   - Case 5: Existing transactions with positive drift (balance > SUM(transactions))
   - Case 6: Existing transactions with negative drift (balance < SUM(transactions))
   - Case 7: High-magnitude positive & negative deltas exceeding Numeric(12,6) max
             (2500000.1234 and -1500000.5000) -> safely chunked with zero overflow
   - Case 8: Simultaneous multi-advertiser batch + ReconciliationService before/after audit
             + downgrade -> upgrade -> idempotent re-upgrade without duplicates.
"""

from __future__ import annotations

from decimal import Decimal
import os
from pathlib import Path
import subprocess
import sys
import uuid

import asyncpg
import pytest
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool

from liteads.ad_server.services.reconciliation_service import ReconciliationService
from liteads.common.alembic_utils import (
    get_authoritative_alembic_head,
    get_authoritative_alembic_heads,
    get_preceding_alembic_revision,
)
from liteads.common.config import get_settings
from liteads.models.base import TransactionType
from liteads.models.finance import Transaction

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
ALEMBIC_INI = BACKEND_DIR / "alembic.ini"
INIT_DB_SQL = BACKEND_DIR / "scripts" / "init_db.sql"
VERSIONS_DIR = BACKEND_DIR / "alembic" / "versions"
RECONCILIATION_PREFIX = "opening_balance_reconciliation:advertiser:"


def _run_alembic(db_name: str, *args: str) -> str:
    env = os.environ.copy()
    env["LITEADS_DATABASE__NAME"] = db_name
    env["PYTHONPATH"] = str(BACKEND_DIR)
    proc = subprocess.run(
        [sys.executable, "-m", "alembic", "-c", str(ALEMBIC_INI), *args],
        cwd=str(BACKEND_DIR),
        env=env,
        capture_output=True,
        text=True,
    )
    out = (proc.stdout + "\n" + proc.stderr).strip()
    assert proc.returncode == 0, f"alembic {' '.join(args)} failed:\n{out}"
    return out


async def _get_pg_connection_params() -> tuple[str, int, str, str]:
    settings = get_settings()
    host = settings.database.host
    port = settings.database.port
    user = settings.database.user
    password = settings.database.password
    return host, port, user, password


def test_migration_revision_z5a6b7c8d9e0_is_single_head_and_non_colliding():
    """Verify graph head is uniquely z5a6b7c8d9e0 -> x3y4z5a6b7c8 and y4z5a6b7c8d9 is unused."""
    heads = get_authoritative_alembic_heads(ALEMBIC_INI)
    assert heads == ["z5a6b7c8d9e0"], f"Expected single head z5a6b7c8d9e0, got {heads}"
    assert get_authoritative_alembic_head(ALEMBIC_INI) == "z5a6b7c8d9e0"
    assert get_preceding_alembic_revision(ALEMBIC_INI) == "x3y4z5a6b7c8"

    for p in VERSIONS_DIR.glob("*.py"):
        assert not p.name.startswith("y4z5a6b7c8d9"), f"Colliding revision file found: {p.name}"


@pytest.mark.asyncio
async def test_advertiser_opening_balance_reconciliation_all_cases_on_postgres():
    """Run full 8-case PostgreSQL 15 upgrade/reconcile/downgrade/re-upgrade verification."""
    host, port, user, password = await _get_pg_connection_params()
    try:
        admin_conn = await asyncpg.connect(
            host=host, port=port, user=user, password=password, database="postgres"
        )
    except Exception as exc:
        pytest.skip(f"Disposable PostgreSQL 15 not reachable at {host}:{port}: {exc}")
        return

    db_name = f"liteads_p1_mig_{uuid.uuid4().hex[:8]}"
    await admin_conn.execute(f'CREATE DATABASE "{db_name}"')

    try:
        # 1. Load baseline schema (which includes Case 1 Demo Advertiser id=1, balance=10000.00, 0 txs)
        baseline_sql = INIT_DB_SQL.read_text(encoding="utf-8")
        conn = await asyncpg.connect(
            host=host, port=port, user=user, password=password, database=db_name
        )
        try:
            await conn.execute(baseline_sql)
        finally:
            await conn.close()

        # 2. Upgrade to x3y4z5a6b7c8 (immediately preceding z5a6b7c8d9e0)
        _run_alembic(db_name, "upgrade", "x3y4z5a6b7c8")

        # 3. Seed synthetic test advertisers covering all 8 mandatory scenarios
        conn = await asyncpg.connect(
            host=host, port=port, user=user, password=password, database=db_name
        )
        try:
            # Case 1 already exists from init_db.sql: id=1 ('Demo Advertiser', balance=10000.00, 0 txs)
            case1_id = 1

            # Case 2: 0 transactions, negative balance (-250.50)
            case2_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ($1, $2, $3, 1) RETURNING id",
                "Case2 Negative Unbacked",
                "Test Co",
                Decimal("-250.50"),
            )

            # Case 3: 0 transactions, zero balance (0.00) -> 0 rows
            case3_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ($1, $2, $3, 1) RETURNING id",
                "Case3 Zero Balance",
                "Test Co",
                Decimal("0.00"),
            )

            # Case 4: Existing transactions & exact balance (380.00) -> 0 rows
            case4_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ($1, $2, $3, 1) RETURNING id",
                "Case4 Exact Match",
                "Test Co",
                Decimal("380.00"),
            )
            await conn.execute(
                """
                INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, description)
                VALUES
                    (1, 500.000000, 'INR', $1, 'legit_case4_dep', 'Legitimate deposit'),
                    (2, -120.000000, 'INR', $1, 'legit_case4_spend', 'Legitimate spend')
                """,
                case4_id,
            )

            # Case 5: Existing transactions & positive drift (sum=400.00, wallet=650.25 -> delta +250.25)
            case5_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ($1, $2, $3, 1) RETURNING id",
                "Case5 Positive Drift",
                "Test Co",
                Decimal("650.25"),
            )
            await conn.execute(
                """
                INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, description)
                VALUES
                    (1, 500.000000, 'INR', $1, 'legit_case5_dep', 'Legitimate deposit'),
                    (2, -100.000000, 'INR', $1, 'legit_case5_spend', 'Legitimate spend')
                """,
                case5_id,
            )

            # Case 6: Existing transactions & negative drift (sum=800.00, wallet=625.75 -> delta -174.25)
            case6_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ($1, $2, $3, 1) RETURNING id",
                "Case6 Negative Drift",
                "Test Co",
                Decimal("625.75"),
            )
            await conn.execute(
                """
                INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, description)
                VALUES
                    (1, 1000.000000, 'INR', $1, 'legit_case6_dep', 'Legitimate deposit'),
                    (2, -200.000000, 'INR', $1, 'legit_case6_spend', 'Legitimate spend')
                """,
                case6_id,
            )

            # Case 7A: Large positive delta exceeding Numeric(12,6) single-row max: 2500000.1234
            # (wallet=2500000.00, existing spend=-0.1234 => exact delta = +2500000.1234)
            case7_pos_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ($1, $2, $3, 1) RETURNING id",
                "Case7 High Pos OverflowGuard",
                "Test Co",
                Decimal("2500000.00"),
            )
            await conn.execute(
                """
                INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, description)
                VALUES (2, -0.123400, 'INR', $1, 'legit_case7_pos_seed', 'Precision seed spend')
                """,
                case7_pos_id,
            )

            # Case 7B: Large negative delta exceeding Numeric(12,6) single-row max: -1500000.5000
            case7_neg_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ($1, $2, $3, 1) RETURNING id",
                "Case7 High Neg OverflowGuard",
                "Test Co",
                Decimal("-1500000.50"),
            )
        finally:
            await conn.close()

        # 4. Run ReconciliationService BEFORE migration -> must detect wallet discrepancies
        db_url = f"postgresql+asyncpg://{user}:{password}@{host}:{port}/{db_name}"
        engine = create_async_engine(db_url, poolclass=NullPool)
        session_factory = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

        try:
            async with session_factory() as session:
                report_before = await ReconciliationService(session).reconcile()
                assert report_before.status == "DISCREPANCY_DETECTED"
                wallet_discs_before = [
                    d for d in report_before.discrepancies if d["metric"] == "wallet_balance"
                ]
                assert {d["entity_id"] for d in wallet_discs_before} == {
                    case1_id,
                    case2_id,
                    case5_id,
                    case6_id,
                    case7_pos_id,
                    case7_neg_id,
                }

            # 5. Upgrade to head (`z5a6b7c8d9e0`)
            _run_alembic(db_name, "upgrade", "head")

            # Verify Case 1..8 results in PostgreSQL
            async with session_factory() as session:
                report_after = await ReconciliationService(session).reconcile()
                wallet_discs_after = [
                    d for d in report_after.discrepancies if d["metric"] == "wallet_balance"
                ]
                assert wallet_discs_after == [], f"Unexpected remaining wallet drift: {wallet_discs_after}"
                adv_discs_after = [
                    d for d in report_after.discrepancies if d["entity_type"] == "advertiser"
                ]
                assert adv_discs_after == [], f"Unexpected advertiser discrepancies: {adv_discs_after}"

                # Fetch every reconciliation row inserted by z5a6b7c8d9e0
                rec_rows = (
                    await session.execute(
                        select(Transaction)
                        .where(Transaction.reference_id.like(f"{RECONCILIATION_PREFIX}%"))
                        .order_by(Transaction.advertiser_id, Transaction.id)
                    )
                ).scalars().all()

                assert all(r.type == TransactionType.ADJUSTMENT for r in rec_rows)
                assert all(abs(r.amount) <= Decimal("999999.999999") for r in rec_rows)

                by_adv: dict[int, list[Transaction]] = {}
                for r in rec_rows:
                    assert r.advertiser_id is not None
                    by_adv.setdefault(r.advertiser_id, []).append(r)

                # Case 1: +10000.000000 (1 chunk)
                assert len(by_adv[case1_id]) == 1
                assert by_adv[case1_id][0].amount == Decimal("10000.000000")
                # Case 2: -250.500000 (1 chunk)
                assert len(by_adv[case2_id]) == 1
                assert by_adv[case2_id][0].amount == Decimal("-250.500000")
                # Case 3 & 4: 0 rows
                assert case3_id not in by_adv
                assert case4_id not in by_adv
                # Case 5: +250.250000 (1 chunk)
                assert len(by_adv[case5_id]) == 1
                assert by_adv[case5_id][0].amount == Decimal("250.250000")
                # Case 6: -174.250000 (1 chunk)
                assert len(by_adv[case6_id]) == 1
                assert by_adv[case6_id][0].amount == Decimal("-174.250000")
                # Case 7A: +2500000.123400 split across 3 chunks
                assert len(by_adv[case7_pos_id]) == 3
                assert sum(r.amount for r in by_adv[case7_pos_id]) == Decimal("2500000.123400")
                # Case 7B: -1500000.500000 split across 2 chunks
                assert len(by_adv[case7_neg_id]) == 2
                assert sum(r.amount for r in by_adv[case7_neg_id]) == Decimal("-1500000.500000")

                total_rec_count = len(rec_rows)

            # 6. Case 8: Idempotent re-upgrade (must insert 0 additional rows)
            _run_alembic(db_name, "upgrade", "head")
            async with session_factory() as session:
                after_reupgrade_count = (
                    await session.execute(
                        select(func.count()).where(Transaction.reference_id.like(f"{RECONCILIATION_PREFIX}%"))
                    )
                ).scalar()
                assert after_reupgrade_count == total_rec_count

            # 7. Downgrade to x3y4z5a6b7c8 -> must remove ONLY reconciliation rows and preserve legit history
            _run_alembic(db_name, "downgrade", "x3y4z5a6b7c8")
            async with session_factory() as session:
                rem_rec = (
                    await session.execute(
                        select(func.count()).where(Transaction.reference_id.like(f"{RECONCILIATION_PREFIX}%"))
                    )
                ).scalar()
                assert rem_rec == 0

                legit_count = (
                    await session.execute(
                        select(func.count()).where(Transaction.reference_id.like("legit_case%"))
                    )
                ).scalar()
                assert legit_count == 7, "Downgrade must preserve all legitimate non-migration transactions"

            # 8. Re-upgrade to head (`z5a6b7c8d9e0`) -> restores exact 0.0000 advertiser drift cleanly
            _run_alembic(db_name, "upgrade", "head")
            async with session_factory() as session:
                final_report = await ReconciliationService(session).reconcile()
                final_wallet_discs = [
                    d for d in final_report.discrepancies if d["metric"] == "wallet_balance"
                ]
                assert final_wallet_discs == []
                final_adv_discs = [
                    d for d in final_report.discrepancies if d["entity_type"] == "advertiser"
                ]
                assert final_adv_discs == []
                final_rec_count = (
                    await session.execute(
                        select(func.count()).where(Transaction.reference_id.like(f"{RECONCILIATION_PREFIX}%"))
                    )
                ).scalar()
                assert final_rec_count == total_rec_count
        finally:
            await engine.dispose()
    finally:
        await admin_conn.execute(
            f"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '{db_name}' AND pid <> pg_backend_pid();"
        )
        await admin_conn.execute(f'DROP DATABASE IF EXISTS "{db_name}"')
        await admin_conn.close()
