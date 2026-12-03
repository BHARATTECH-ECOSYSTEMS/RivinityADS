"""
Regression & Verification Suite for Canonical Migration `z5a6b7c8d9e0`
(Advertiser Opening-Balance & Partial-History Ledger Reconciliation).

Covers:
1. Alembic single-head integrity (`z5a6b7c8d9e0`, revising `x3y4z5a6b7c8`, zero `y4z5a6b7c8d9` collision).
2. Clean empty-DB migration execution (`0` errors, `0` spurious rows).
3. All mandatory wallet/ledger drift & chunking scenarios simultaneously:
   - Zero-tx positive balance (`opening_balance:advertiser:<id>:chunk:<n>`)
   - Zero-tx negative balance
   - Zero-tx zero balance (`0` rows inserted)
   - Complete existing history (`delta == 0`, `0` rows inserted)
   - Partial existing history with positive drift (`partial_history_reconciliation:advertiser:<id>:chunk:<n>`)
   - Partial existing history with negative drift
   - Positive & negative magnitudes exceeding `Numeric(12, 6)` capacity (`> 999999.999999`)
4. Invariants:
   - `advertisers.balance` is never modified
   - Zero `TransactionType.DEPOSIT (1)` rows fabricated
   - `ReconciliationService.reconcile()` reports 0 `wallet_balance` discrepancies after `upgrade()`
   - Strict zero-tolerance SQL drift check (`balance - SUM(amount) != 0`) returns 0 rows
   - `downgrade()` is strictly non-destructive (preserves financial ledger history)
   - Re-running `upgrade()` is idempotent and collision-free on `uq_transactions_reference_id`
5. Optional live PostgreSQL 15 Alembic end-to-end test (runs when `TEST_DATABASE_URL` is set).
"""

from __future__ import annotations

from decimal import Decimal
import importlib.util
import os
from pathlib import Path
import subprocess
import sys
import uuid

from alembic.migration import MigrationContext
from alembic.operations import Operations
import pytest
import sqlalchemy as sa
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool

from liteads.ad_server.services.reconciliation_service import ReconciliationService
from liteads.common.alembic_utils import (
    get_authoritative_alembic_head,
    get_authoritative_alembic_heads,
    get_preceding_alembic_revision,
)
from liteads.models.base import Base, TransactionType
from liteads.models.finance import Transaction

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
ALEMBIC_INI = BACKEND_DIR / "alembic.ini"
VERSIONS_DIR = BACKEND_DIR / "alembic" / "versions"
MIGRATION_PATH = VERSIONS_DIR / "z5a6b7c8d9e0_reconcile_advertiser_opening_balances.py"

OPENING_PREFIX = "opening_balance:advertiser:"
PARTIAL_PREFIX = "partial_history_reconciliation:advertiser:"
MAX_TX_ABS = Decimal("999999.999999")


def _load_migration_module():
    spec = importlib.util.spec_from_file_location("z5a6b7c8d9e0_migration", MIGRATION_PATH)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _create_sqlite_finance_schema(db_path: Path) -> sa.Engine:
    """Create a realistic SQLite schema matching `advertisers`, `transactions`, and reconciliation tables."""
    engine = create_engine(f"sqlite:///{db_path}")
    with engine.begin() as conn:
        Base.metadata.create_all(conn)
        # Ensure `updated_at` and unique `reference_id` exist as in PostgreSQL Alembic schema
        cols = {c["name"] for c in sa.inspect(conn).get_columns("transactions")}
        if "updated_at" not in cols:
            conn.execute(text("ALTER TABLE transactions ADD COLUMN updated_at DATETIME"))
    return engine


def test_alembic_single_head_is_z5a6b7c8d9e0_and_non_colliding():
    """Verify linear Alembic head is z5a6b7c8d9e0 -> x3y4z5a6b7c8 without y4z5a6b7c8d9 collisions."""
    heads = get_authoritative_alembic_heads(ALEMBIC_INI)
    assert heads == ["z5a6b7c8d9e0"], f"Expected single head z5a6b7c8d9e0, got {heads}"
    assert get_authoritative_alembic_head(ALEMBIC_INI) == "z5a6b7c8d9e0"
    assert get_preceding_alembic_revision(ALEMBIC_INI) == "x3y4z5a6b7c8"

    for path in VERSIONS_DIR.glob("*.py"):
        assert not path.name.startswith("y4z5a6b7c8d9"), f"Colliding revision file found: {path.name}"


def test_clean_empty_database_upgrade_and_downgrade(tmp_path: Path):
    """Clean DB with zero advertisers executes upgrade/downgrade cleanly with zero ledger rows."""
    db_path = tmp_path / "clean_empty.db"
    engine = _create_sqlite_finance_schema(db_path)
    mod = _load_migration_module()

    try:
        with engine.begin() as conn:
            mc = MigrationContext.configure(conn)
            with Operations.context(mc):
                mod.upgrade()

            tx_count = conn.execute(text("SELECT COUNT(*) FROM transactions")).scalar_one()
            assert tx_count == 0

            with Operations.context(mc):
                mod.downgrade()

            tx_count_after_down = conn.execute(text("SELECT COUNT(*) FROM transactions")).scalar_one()
            assert tx_count_after_down == 0
    finally:
        engine.dispose()


@pytest.mark.asyncio
async def test_all_opening_and_partial_drift_cases_reconciliation_and_non_destructive_downgrade(tmp_path: Path):
    """Verify all 7+ edge cases, wallet preservation, ReconciliationService audit, and non-destructive downgrade."""
    db_path = tmp_path / "reconcile_cases.db"
    sync_engine = _create_sqlite_finance_schema(db_path)
    mod = _load_migration_module()

    try:
        with sync_engine.begin() as conn:
            # Insert all edge-case advertisers
            # 1. Zero tx, positive balance
            conn.execute(
                text("INSERT INTO advertisers (id, name, company, balance, daily_budget, status, created_at, updated_at) "
                     "VALUES (1, 'Case1 ZeroTx Pos', 'Co1', '10000.0000', 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            # 2. Zero tx, negative balance
            conn.execute(
                text("INSERT INTO advertisers (id, name, company, balance, daily_budget, status, created_at, updated_at) "
                     "VALUES (2, 'Case2 ZeroTx Neg', 'Co2', '-250.5000', 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            # 3. Zero tx, zero balance
            conn.execute(
                text("INSERT INTO advertisers (id, name, company, balance, daily_budget, status, created_at, updated_at) "
                     "VALUES (3, 'Case3 ZeroTx Zero', 'Co3', '0.0000', 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            # 4. Complete history (delta == 0)
            conn.execute(
                text("INSERT INTO advertisers (id, name, company, balance, daily_budget, status, created_at, updated_at) "
                     "VALUES (4, 'Case4 CompleteHistory', 'Co4', '380.0000', 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            conn.execute(
                text("INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, is_cleared, description, created_at, updated_at) VALUES "
                     "(1, '500.000000', 'INR', 4, 'legit_c4_dep', 1, 'Legit deposit', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP), "
                     "(2, '-120.000000', 'INR', 4, 'legit_c4_spend', 1, 'Legit spend', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            # 5. Partial history, positive drift (ledger sum 400.00, wallet 650.25 -> delta +250.25)
            conn.execute(
                text("INSERT INTO advertisers (id, name, company, balance, daily_budget, status, created_at, updated_at) "
                     "VALUES (5, 'Case5 Partial Pos', 'Co5', '650.2500', 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            conn.execute(
                text("INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, is_cleared, description, created_at, updated_at) VALUES "
                     "(1, '500.000000', 'INR', 5, 'legit_c5_dep', 1, 'Legit deposit', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP), "
                     "(2, '-100.000000', 'INR', 5, 'legit_c5_spend', 1, 'Legit spend', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            # 6. Partial history, negative drift (ledger sum 800.00, wallet 625.75 -> delta -174.25)
            conn.execute(
                text("INSERT INTO advertisers (id, name, company, balance, daily_budget, status, created_at, updated_at) "
                     "VALUES (6, 'Case6 Partial Neg', 'Co6', '625.7500', 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            conn.execute(
                text("INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, is_cleared, description, created_at, updated_at) VALUES "
                     "(1, '1000.000000', 'INR', 6, 'legit_c6_dep', 1, 'Legit deposit', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP), "
                     "(2, '-200.000000', 'INR', 6, 'legit_c6_spend', 1, 'Legit spend', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            # 7A. Large positive zero-tx balance > Numeric(12,6) max: +2500000.7525
            conn.execute(
                text("INSERT INTO advertisers (id, name, company, balance, daily_budget, status, created_at, updated_at) "
                     "VALUES (7, 'Case7A Large Pos', 'Co7A', '2500000.7525', 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            # 7B. Large negative partial-history drift > Numeric(12,6) max:
            # existing deposit +100.00, wallet -1499900.1250 -> delta = -1500000.1250
            conn.execute(
                text("INSERT INTO advertisers (id, name, company, balance, daily_budget, status, created_at, updated_at) "
                     "VALUES (8, 'Case7B Large Neg', 'Co7B', '-1499900.1250', 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            conn.execute(
                text("INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, is_cleared, description, created_at, updated_at) VALUES "
                     "(1, '100.000000', 'INR', 8, 'legit_c8_dep', 1, 'Legit deposit', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )

            expected_wallets = {
                1: Decimal("10000.0000"),
                2: Decimal("-250.5000"),
                3: Decimal("0.0000"),
                4: Decimal("380.0000"),
                5: Decimal("650.2500"),
                6: Decimal("625.7500"),
                7: Decimal("2500000.7525"),
                8: Decimal("-1499900.1250"),
            }
            initial_deposit_count = conn.execute(
                text("SELECT COUNT(*) FROM transactions WHERE type = 1")
            ).scalar_one()
            initial_tx_count = conn.execute(text("SELECT COUNT(*) FROM transactions")).scalar_one()
            assert initial_deposit_count == 4
            assert initial_tx_count == 7

            before_sums = {
                int(r[0]): Decimal(str(r[1])).quantize(Decimal("0.000001"))
                for r in conn.execute(
                    text(
                        "SELECT a.id, COALESCE(SUM(t.amount), 0) "
                        "FROM advertisers a LEFT JOIN transactions t ON t.advertiser_id = a.id "
                        "GROUP BY a.id ORDER BY a.id"
                    )
                ).all()
            }
            assert before_sums == {
                1: Decimal("0.000000"),
                2: Decimal("0.000000"),
                3: Decimal("0.000000"),
                4: Decimal("380.000000"),
                5: Decimal("400.000000"),
                6: Decimal("800.000000"),
                7: Decimal("0.000000"),
                8: Decimal("100.000000"),
            }

        # Verify ReconciliationService BEFORE upgrade detects the 6 drifted advertisers
        async_engine = create_async_engine(f"sqlite+aiosqlite:///{db_path}", poolclass=NullPool)
        async_session_factory = sessionmaker(async_engine, class_=AsyncSession, expire_on_commit=False)
        try:
            async with async_session_factory() as session:
                before_report = await ReconciliationService(session).reconcile()
                assert before_report.status == "DISCREPANCY_DETECTED"
                before_wallet_ids = {
                    d["entity_id"] for d in before_report.discrepancies if d["metric"] == "wallet_balance"
                }
                assert before_wallet_ids == {1, 2, 5, 6, 7, 8}
        finally:
            await async_engine.dispose()

        # Run canonical migration upgrade()
        with sync_engine.begin() as conn:
            mc = MigrationContext.configure(conn)
            with Operations.context(mc):
                mod.upgrade()

            # Check wallets are completely unchanged
            wallet_rows = conn.execute(text("SELECT id, balance FROM advertisers ORDER BY id")).all()
            for adv_id, bal in wallet_rows:
                assert Decimal(str(bal)).quantize(Decimal("0.0001")) == expected_wallets[adv_id]

            # Check zero DEPOSIT rows were fabricated
            after_deposit_count = conn.execute(
                text("SELECT COUNT(*) FROM transactions WHERE type = 1")
            ).scalar_one()
            assert after_deposit_count == initial_deposit_count

            # Inspect all newly inserted migration transactions
            new_txs = conn.execute(
                text(
                    "SELECT advertiser_id, type, amount, currency, reference_id, is_cleared, description, created_at, updated_at "
                    "FROM transactions WHERE reference_id NOT LIKE 'legit_%' ORDER BY advertiser_id, id"
                )
            ).mappings().all()

            by_adv: dict[int, list[dict]] = {}
            for row in new_txs:
                assert row["type"] == TransactionType.ADJUSTMENT.value
                assert row["currency"] == "INR"
                assert bool(row["is_cleared"]) is True
                assert row["created_at"] is not None
                assert row["updated_at"] is not None
                amt = Decimal(str(row["amount"])).quantize(Decimal("0.000001"))
                assert Decimal("0") < abs(amt) <= MAX_TX_ABS
                by_adv.setdefault(int(row["advertiser_id"]), []).append(dict(row))

            # Cases 3 & 4 must have 0 migration rows
            assert 3 not in by_adv
            assert 4 not in by_adv

            # Cases 1 & 2 (tx_count == 0 -> opening_balance prefix & description)
            assert len(by_adv[1]) == 1
            assert by_adv[1][0]["reference_id"] == f"{OPENING_PREFIX}1:chunk:1"
            assert "Opening balance ledger backfill" in by_adv[1][0]["description"]
            assert Decimal(str(by_adv[1][0]["amount"])) == Decimal("10000.000000")

            assert len(by_adv[2]) == 1
            assert by_adv[2][0]["reference_id"] == f"{OPENING_PREFIX}2:chunk:1"
            assert "Opening balance ledger backfill" in by_adv[2][0]["description"]
            assert Decimal(str(by_adv[2][0]["amount"])) == Decimal("-250.500000")

            # Cases 5 & 6 (tx_count > 0 -> partial_history_reconciliation prefix & description)
            assert len(by_adv[5]) == 1
            assert by_adv[5][0]["reference_id"] == f"{PARTIAL_PREFIX}5:chunk:1"
            assert "Partial-history balance reconciliation adjustment" in by_adv[5][0]["description"]
            assert Decimal(str(by_adv[5][0]["amount"])) == Decimal("250.250000")

            assert len(by_adv[6]) == 1
            assert by_adv[6][0]["reference_id"] == f"{PARTIAL_PREFIX}6:chunk:1"
            assert "Partial-history balance reconciliation adjustment" in by_adv[6][0]["description"]
            assert Decimal(str(by_adv[6][0]["amount"])) == Decimal("-174.250000")

            # Case 7A: +2500000.7525 split into 3 chunks
            assert len(by_adv[7]) == 3
            assert [r["reference_id"] for r in by_adv[7]] == [
                f"{OPENING_PREFIX}7:chunk:1",
                f"{OPENING_PREFIX}7:chunk:2",
                f"{OPENING_PREFIX}7:chunk:3",
            ]
            assert "chunk 1/3" in by_adv[7][0]["description"]
            assert "chunk 3/3" in by_adv[7][2]["description"]
            assert sum(Decimal(str(r["amount"])) for r in by_adv[7]) == Decimal("2500000.752500")

            # Case 7B: -1500000.1250 split into 2 chunks
            assert len(by_adv[8]) == 2
            assert [r["reference_id"] for r in by_adv[8]] == [
                f"{PARTIAL_PREFIX}8:chunk:1",
                f"{PARTIAL_PREFIX}8:chunk:2",
            ]
            assert "chunk 1/2" in by_adv[8][0]["description"]
            assert "chunk 2/2" in by_adv[8][1]["description"]
            assert sum(Decimal(str(r["amount"])) for r in by_adv[8]) == Decimal("-1500000.125000")

            # Strict zero-tolerance SQL check across all advertisers
            drift_rows = conn.execute(
                text(
                    """
                    SELECT a.id, a.balance, COALESCE(SUM(t.amount), 0) AS ledger_sum
                    FROM advertisers a
                    LEFT JOIN transactions t ON t.advertiser_id = a.id
                    GROUP BY a.id, a.balance
                    HAVING ROUND(a.balance - COALESCE(SUM(t.amount), 0), 6) != 0
                    """
                )
            ).all()
            assert drift_rows == [], f"Unexpected remaining drift: {drift_rows}"

            total_tx_after_upgrade = conn.execute(text("SELECT COUNT(*) FROM transactions")).scalar_one()
            assert total_tx_after_upgrade == initial_tx_count + 9

            after_sums = {
                int(r[0]): Decimal(str(r[1])).quantize(Decimal("0.000001"))
                for r in conn.execute(
                    text(
                        "SELECT a.id, COALESCE(SUM(t.amount), 0) "
                        "FROM advertisers a LEFT JOIN transactions t ON t.advertiser_id = a.id "
                        "GROUP BY a.id ORDER BY a.id"
                    )
                ).all()
            }
            assert after_sums == {k: v.quantize(Decimal("0.000001")) for k, v in expected_wallets.items()}
            assert sum(after_sums.values()) == sum(expected_wallets.values()).quantize(Decimal("0.000001"))

        # Verify ReconciliationService AFTER upgrade reports 0 wallet discrepancies
        async_engine = create_async_engine(f"sqlite+aiosqlite:///{db_path}", poolclass=NullPool)
        async_session_factory = sessionmaker(async_engine, class_=AsyncSession, expire_on_commit=False)
        try:
            async with async_session_factory() as session:
                after_report = await ReconciliationService(session).reconcile()
                after_wallet_discs = [
                    d for d in after_report.discrepancies if d["metric"] == "wallet_balance"
                ]
                assert after_wallet_discs == [], f"Unexpected wallet discrepancies: {after_wallet_discs}"
                after_adv_discs = [
                    d for d in after_report.discrepancies if d["entity_type"] == "advertiser"
                ]
                assert after_adv_discs == []
        finally:
            await async_engine.dispose()

        # Verify non-destructive downgrade() preserves all financial history
        with sync_engine.begin() as conn:
            mc = MigrationContext.configure(conn)
            with Operations.context(mc):
                mod.downgrade()

            tx_count_after_down = conn.execute(text("SELECT COUNT(*) FROM transactions")).scalar_one()
            assert tx_count_after_down == total_tx_after_upgrade

            # Verify re-upgrade is strictly idempotent (0 new rows)
            with Operations.context(mc):
                mod.upgrade()

            tx_count_after_reup = conn.execute(text("SELECT COUNT(*) FROM transactions")).scalar_one()
            assert tx_count_after_reup == total_tx_after_upgrade

            # Verify subsequent drift after initial reconciliation increments chunk index cleanly without uq collision
            conn.execute(text("UPDATE advertisers SET balance = '10050.0000' WHERE id = 1"))
            with Operations.context(mc):
                mod.upgrade()

            adv1_refs = conn.execute(
                text("SELECT reference_id, amount FROM transactions WHERE advertiser_id = 1 ORDER BY id")
            ).all()
            assert adv1_refs == [
                (f"{OPENING_PREFIX}1:chunk:1", Decimal("10000.000000")),
                (f"{PARTIAL_PREFIX}1:chunk:1", Decimal("50.000000")),
            ]
    finally:
        sync_engine.dispose()


@pytest.mark.asyncio
async def test_next_chunk_index_table_wide_avoids_orphaned_reference_collision(tmp_path: Path):
    """Verify _next_chunk_index scans table-wide so orphaned rows (advertiser_id IS NULL) cannot collide."""
    db_path = tmp_path / "orphaned_ref.db"
    sync_engine = _create_sqlite_finance_schema(db_path)
    mod = _load_migration_module()

    try:
        with sync_engine.begin() as conn:
            conn.execute(
                text("INSERT INTO advertisers (id, name, company, balance, daily_budget, status, created_at, updated_at) "
                     "VALUES (1, 'OrphanCheck', 'Co', '500.0000', 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            # Simulate an orphaned transaction with advertiser_id = NULL holding chunk:1
            conn.execute(
                text("INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, is_cleared, description, created_at, updated_at) "
                     "VALUES (6, '0.000000', 'INR', NULL, 'opening_balance:advertiser:1:chunk:1', 1, 'Orphaned ref', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
            )
            mc = MigrationContext.configure(conn)
            with Operations.context(mc):
                mod.upgrade()

            refs = conn.execute(
                text("SELECT reference_id, amount FROM transactions WHERE advertiser_id = 1 ORDER BY id")
            ).all()
            assert refs == [(f"{OPENING_PREFIX}1:chunk:2", Decimal("500.000000"))]
    finally:
        sync_engine.dispose()


@pytest.mark.skipif(
    not os.getenv("TEST_DATABASE_URL"),
    reason="Live PostgreSQL 15 Alembic migration test requires TEST_DATABASE_URL environment variable",
)
@pytest.mark.asyncio
async def test_live_postgres_alembic_upgrade_downgrade_reupgrade():
    """Live PostgreSQL 15 verification of clean DB, all 7 drift cases, non-destructive downgrade, and idempotent re-upgrade."""
    import asyncpg
    from liteads.common.config import get_settings

    settings = get_settings()
    host = settings.database.host
    port = settings.database.port
    user = settings.database.user
    password = settings.database.password

    clean_db = f"liteads_r02_clean_{uuid.uuid4().hex[:8]}"
    db_name = f"liteads_r02_test_{uuid.uuid4().hex[:8]}"
    admin_conn = await asyncpg.connect(host=host, port=port, user=user, password=password, database="postgres")
    try:
        # Part 1: Clean database upgrade (0 advertisers -> 0 spurious ledger rows)
        await admin_conn.execute(f'CREATE DATABASE "{clean_db}"')
        clean_conn = await asyncpg.connect(host=host, port=port, user=user, password=password, database=clean_db)
        try:
            init_sql = (BACKEND_DIR / "scripts" / "init_db.sql").read_text(encoding="utf-8")
            await clean_conn.execute(init_sql)
            await clean_conn.execute("TRUNCATE TABLE creatives, campaigns, ad_slots, publishers, advertisers RESTART IDENTITY CASCADE")
        finally:
            await clean_conn.close()

        clean_env = os.environ.copy()
        clean_env["LITEADS_DATABASE__NAME"] = clean_db
        clean_env["PYTHONPATH"] = str(BACKEND_DIR)
        subprocess.run(
            [sys.executable, "-m", "alembic", "-c", str(ALEMBIC_INI), "upgrade", "head"],
            cwd=str(BACKEND_DIR),
            env=clean_env,
            capture_output=True,
            text=True,
            check=True,
        )
        clean_conn = await asyncpg.connect(host=host, port=port, user=user, password=password, database=clean_db)
        try:
            assert await clean_conn.fetchval("SELECT COUNT(*) FROM transactions") == 0
        finally:
            await clean_conn.close()

        # Part 2: Existing DB at x3y4z5a6b7c8 with all 7 edge cases simultaneously
        await admin_conn.execute(f'CREATE DATABASE "{db_name}"')
        conn = await asyncpg.connect(host=host, port=port, user=user, password=password, database=db_name)
        try:
            init_sql = (BACKEND_DIR / "scripts" / "init_db.sql").read_text(encoding="utf-8")
            await conn.execute(init_sql)
        finally:
            await conn.close()

        env = os.environ.copy()
        env["LITEADS_DATABASE__NAME"] = db_name
        env["PYTHONPATH"] = str(BACKEND_DIR)

        subprocess.run(
            [sys.executable, "-m", "alembic", "-c", str(ALEMBIC_INI), "upgrade", "x3y4z5a6b7c8"],
            cwd=str(BACKEND_DIR),
            env=env,
            capture_output=True,
            text=True,
            check=True,
        )

        conn = await asyncpg.connect(host=host, port=port, user=user, password=password, database=db_name)
        try:
            # Demo Advertiser (id=1) from init_db.sql already has balance 10000.00 & 0 transactions (Case 1)
            case1_id = await conn.fetchval("SELECT id FROM advertisers WHERE name = 'Demo Advertiser'")
            assert case1_id is not None

            case2_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ('PG Case2 Neg', 'Co', -250.50, 1) RETURNING id"
            )
            case3_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ('PG Case3 Zero', 'Co', 0.00, 1) RETURNING id"
            )
            case4_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ('PG Case4 Exact', 'Co', 380.00, 1) RETURNING id"
            )
            await conn.execute(
                "INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, description) VALUES "
                "(1, 500.000000, 'INR', $1, 'pg_legit_c4_dep', 'Legit deposit'), "
                "(2, -120.000000, 'INR', $1, 'pg_legit_c4_spend', 'Legit spend')",
                case4_id,
            )
            case5_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ('PG Case5 Partial Pos', 'Co', 650.25, 1) RETURNING id"
            )
            await conn.execute(
                "INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, description) VALUES "
                "(1, 500.000000, 'INR', $1, 'pg_legit_c5_dep', 'Legit deposit'), "
                "(2, -100.000000, 'INR', $1, 'pg_legit_c5_spend', 'Legit spend')",
                case5_id,
            )
            case6_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ('PG Case6 Partial Neg', 'Co', 625.75, 1) RETURNING id"
            )
            await conn.execute(
                "INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, description) VALUES "
                "(1, 1000.000000, 'INR', $1, 'pg_legit_c6_dep', 'Legit deposit'), "
                "(2, -200.000000, 'INR', $1, 'pg_legit_c6_spend', 'Legit spend')",
                case6_id,
            )
            case7_pos_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ('PG Case7A High Pos', 'Co', 2500000.75, 1) RETURNING id"
            )
            case7_neg_id = await conn.fetchval(
                "INSERT INTO advertisers (name, company, balance, status) VALUES ('PG Case7B High Neg', 'Co', -1499900.12, 1) RETURNING id"
            )
            await conn.execute(
                "INSERT INTO transactions (type, amount, currency, advertiser_id, reference_id, description) VALUES "
                "(1, 100.000000, 'INR', $1, 'pg_legit_c7b_dep', 'Legit deposit')",
                case7_neg_id,
            )

            before_wallets = {
                r["id"]: Decimal(str(r["balance"]))
                for r in await conn.fetch("SELECT id, balance FROM advertisers ORDER BY id")
            }
            initial_deposit_count = await conn.fetchval("SELECT COUNT(*) FROM transactions WHERE type = 1")
            initial_tx_count = await conn.fetchval("SELECT COUNT(*) FROM transactions")
        finally:
            await conn.close()

        # Upgrade to head (z5a6b7c8d9e0)
        subprocess.run(
            [sys.executable, "-m", "alembic", "-c", str(ALEMBIC_INI), "upgrade", "head"],
            cwd=str(BACKEND_DIR),
            env=env,
            capture_output=True,
            text=True,
            check=True,
        )

        conn = await asyncpg.connect(host=host, port=port, user=user, password=password, database=db_name)
        try:
            after_wallets = {
                r["id"]: Decimal(str(r["balance"]))
                for r in await conn.fetch("SELECT id, balance FROM advertisers ORDER BY id")
            }
            assert after_wallets == before_wallets, "Migration must not modify advertisers.balance"
            assert await conn.fetchval("SELECT COUNT(*) FROM transactions WHERE type = 1") == initial_deposit_count

            drift_rows = await conn.fetch(
                """
                SELECT a.id, a.balance, COALESCE(SUM(t.amount), 0) AS ledger_sum
                FROM advertisers a
                LEFT JOIN transactions t ON t.advertiser_id = a.id
                GROUP BY a.id, a.balance
                HAVING (a.balance - COALESCE(SUM(t.amount), 0)) != 0
                """
            )
            assert drift_rows == [], f"Unexpected PG ledger drift: {drift_rows}"

            new_rows = await conn.fetch(
                "SELECT advertiser_id, type, amount, reference_id FROM transactions "
                "WHERE reference_id NOT LIKE 'pg_legit_%' ORDER BY advertiser_id, id"
            )
            assert all(r["type"] == TransactionType.ADJUSTMENT.value for r in new_rows)
            assert all(Decimal("0") < abs(Decimal(str(r["amount"]))) <= MAX_TX_ABS for r in new_rows)

            by_adv: dict[int, list] = {}
            for r in new_rows:
                by_adv.setdefault(int(r["advertiser_id"]), []).append(r)

            assert case3_id not in by_adv
            assert case4_id not in by_adv
            assert by_adv[case1_id][0]["reference_id"] == f"{OPENING_PREFIX}{case1_id}:chunk:1"
            assert by_adv[case2_id][0]["reference_id"] == f"{OPENING_PREFIX}{case2_id}:chunk:1"
            assert by_adv[case5_id][0]["reference_id"] == f"{PARTIAL_PREFIX}{case5_id}:chunk:1"
            assert by_adv[case6_id][0]["reference_id"] == f"{PARTIAL_PREFIX}{case6_id}:chunk:1"
            assert len(by_adv[case7_pos_id]) == 3
            assert sum(Decimal(str(r["amount"])) for r in by_adv[case7_pos_id]) == Decimal("2500000.750000")
            assert len(by_adv[case7_neg_id]) == 2
            assert sum(Decimal(str(r["amount"])) for r in by_adv[case7_neg_id]) == Decimal("-1500000.120000")

            tx_count_after_upgrade = await conn.fetchval("SELECT COUNT(*) FROM transactions")
            assert tx_count_after_upgrade == initial_tx_count + 10
        finally:
            await conn.close()

        engine = create_async_engine(f"postgresql+asyncpg://{user}:{password}@{host}:{port}/{db_name}", poolclass=NullPool)
        async_sf = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
        try:
            async with async_sf() as session:
                report = await ReconciliationService(session).reconcile()
                assert [d for d in report.discrepancies if d["metric"] == "wallet_balance"] == []
        finally:
            await engine.dispose()

        # Non-destructive downgrade to x3y4z5a6b7c8 and idempotent re-upgrade to head
        subprocess.run(
            [sys.executable, "-m", "alembic", "-c", str(ALEMBIC_INI), "downgrade", "x3y4z5a6b7c8"],
            cwd=str(BACKEND_DIR),
            env=env,
            capture_output=True,
            text=True,
            check=True,
        )
        conn = await asyncpg.connect(host=host, port=port, user=user, password=password, database=db_name)
        try:
            assert await conn.fetchval("SELECT COUNT(*) FROM transactions") == tx_count_after_upgrade
        finally:
            await conn.close()

        subprocess.run(
            [sys.executable, "-m", "alembic", "-c", str(ALEMBIC_INI), "upgrade", "head"],
            cwd=str(BACKEND_DIR),
            env=env,
            capture_output=True,
            text=True,
            check=True,
        )
        conn = await asyncpg.connect(host=host, port=port, user=user, password=password, database=db_name)
        try:
            assert await conn.fetchval("SELECT COUNT(*) FROM transactions") == tx_count_after_upgrade
        finally:
            await conn.close()
    finally:
        for target_db in (clean_db, db_name):
            await admin_conn.execute(
                f"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '{target_db}' AND pid <> pg_backend_pid();"
            )
            await admin_conn.execute(f'DROP DATABASE IF EXISTS "{target_db}"')
        await admin_conn.close()
