"""Reconcile advertiser wallet balances with immutable transaction ledger entries.

Revision ID: z5a6b7c8d9e0
Revises: x3y4z5a6b7c8
Create Date: 2026-12-03 15:05:00.000000

Accounting & Security Design:
1. Why TransactionType.ADJUSTMENT (6) is used instead of DEPOSIT (1):
   - Unbacked wallet balances (from pre-ledger seed scripts such as `init_db.sql`
     or legacy/partial ledger drift) have no corresponding verified cash inflow or
     paid `PaymentRequest` record.
   - Recording them as `TransactionType.DEPOSIT (1)` would fabricate cash deposits
     and distort cash-inflow reporting / payment-provider reconciliation audits.
   - Using `TransactionType.ADJUSTMENT (6)` reconciles the immutable ledger sum
     (`SUM(transactions.amount)`) to `advertisers.balance` while keeping cash
     deposits strictly tied to verified payment flows.

2. Accounting Distinction (Zero-Transaction Backfill vs. Partial-History Drift):
   - Zero-transaction opening balance (`tx_count == 0` and `balance != 0`):
     Uses reference prefix `opening_balance:advertiser:<id>:chunk:<n>` and
     description `Opening balance ledger backfill ...`.
   - Partial-history / drifted ledger (`tx_count > 0` and `delta != 0`):
     Uses reference prefix `partial_history_reconciliation:advertiser:<id>:chunk:<n>`
     and description `Partial-history balance reconciliation adjustment ...`.
   - Both categories preserve `advertisers.balance` untouched and never mutate or
     delete any pre-existing `transactions` rows.

3. `Numeric(12, 6)` Overflow Protection:
   - `transactions.amount` has precision `NUMERIC(12, 6)` (max absolute single-row
     value `999999.999999`), whereas `advertisers.balance` can hold `DECIMAL(15, 2)`
     or `NUMERIC(12, 4)` magnitudes above `999999.999999`.
   - Any `|delta| > 999999.999999` is split deterministically using exact `Decimal`
     arithmetic into chunks `<= 999999.999999`, with the final chunk carrying the
     exact signed remainder so `SUM(chunks) == delta` with zero rounding drift.

4. Non-Destructive `downgrade()` Policy:
   - Financial ledger entries in `transactions` are immutable audit records.
   - `downgrade()` is intentionally a non-destructive no-op and NEVER deletes
     financial ledger rows. Re-running `upgrade()` after a downgrade is strictly
     idempotent because reconciled accounts have `delta == 0`.
"""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
import re
from typing import Any, Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "z5a6b7c8d9e0"
down_revision: Union[str, Sequence[str], None] = "x3y4z5a6b7c8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

ADJUSTMENT_TX_TYPE = 6  # TransactionType.ADJUSTMENT
OPENING_REF_PREFIX = "opening_balance:advertiser:"
PARTIAL_REF_PREFIX = "partial_history_reconciliation:advertiser:"
MAX_TX_ABS_AMOUNT = Decimal("999999.999999")
AMOUNT_SCALE = Decimal("0.000001")
_CHUNK_SUFFIX_RE = re.compile(r":chunk:(\d+)$")


def _to_decimal(value: Any) -> Decimal:
    """Convert database numeric value to exact Decimal without binary float drift."""
    if value is None:
        return Decimal("0")
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value))


def _split_decimal_chunks(delta: Decimal) -> list[Decimal]:
    """Split a non-zero Decimal delta into bounded chunks within Numeric(12, 6)."""
    quantized = delta.quantize(AMOUNT_SCALE)
    if quantized == Decimal("0"):
        return []

    sign = Decimal("-1") if quantized < Decimal("0") else Decimal("1")
    remaining = abs(quantized)
    chunks: list[Decimal] = []

    while remaining > Decimal("0"):
        part = min(MAX_TX_ABS_AMOUNT, remaining)
        chunks.append((sign * part).quantize(AMOUNT_SCALE))
        remaining -= part

    return chunks


def _next_chunk_index(conn: sa.Connection, prefix: str) -> int:
    """Return the next unused 1-based chunk index for a table-wide reference prefix."""
    existing_refs = conn.execute(
        sa.text(
            "SELECT reference_id FROM transactions "
            "WHERE reference_id LIKE :pattern"
        ),
        {"pattern": f"{prefix}%"},
    ).scalars().all()

    max_idx = 0
    for ref in existing_refs:
        if not ref:
            continue
        match = _CHUNK_SUFFIX_RE.search(ref)
        if match:
            idx = int(match.group(1))
            if idx > max_idx:
                max_idx = idx
    return max_idx + 1


def upgrade() -> None:
    """Reconcile unbacked advertiser balances and ledger drift into transactions."""
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    tx_columns = {col["name"] for col in inspector.get_columns("transactions")}

    advertiser_rows = conn.execute(
        sa.text(
            """
            SELECT
                a.id AS advertiser_id,
                a.balance AS wallet_balance,
                COUNT(t.id) AS tx_count,
                COALESCE(SUM(t.amount), 0) AS ledger_sum
            FROM advertisers AS a
            LEFT JOIN transactions AS t
                ON t.advertiser_id = a.id
            GROUP BY a.id, a.balance
            ORDER BY a.id ASC
            """
        )
    ).mappings().all()

    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    rows_to_insert: list[dict[str, Any]] = []

    for row in advertiser_rows:
        adv_id = int(row["advertiser_id"])
        tx_count = int(row["tx_count"] or 0)
        wallet_balance = _to_decimal(row["wallet_balance"])
        ledger_sum = _to_decimal(row["ledger_sum"])
        delta = (wallet_balance - ledger_sum).quantize(AMOUNT_SCALE)

        if delta == Decimal("0"):
            continue

        chunks = _split_decimal_chunks(delta)
        if not chunks:
            continue

        is_opening = tx_count == 0
        base_prefix = (
            f"{OPENING_REF_PREFIX}{adv_id}:chunk:"
            if is_opening
            else f"{PARTIAL_REF_PREFIX}{adv_id}:chunk:"
        )
        start_idx = _next_chunk_index(conn, base_prefix)
        total_chunks = len(chunks)

        for offset, chunk_amount in enumerate(chunks):
            chunk_num = offset + 1
            ref_id = f"{base_prefix}{start_idx + offset}"
            if is_opening:
                description = (
                    "Opening balance ledger backfill (revision z5a6b7c8d9e0)"
                    if total_chunks == 1
                    else f"Opening balance ledger backfill (chunk {chunk_num}/{total_chunks}, revision z5a6b7c8d9e0)"
                )
            else:
                description = (
                    "Partial-history balance reconciliation adjustment (revision z5a6b7c8d9e0)"
                    if total_chunks == 1
                    else f"Partial-history balance reconciliation adjustment (chunk {chunk_num}/{total_chunks}, revision z5a6b7c8d9e0)"
                )

            record: dict[str, Any] = {
                "type": ADJUSTMENT_TX_TYPE,
                "amount": chunk_amount,
                "currency": "INR",
                "advertiser_id": adv_id,
                "reference_id": ref_id,
                "description": description,
                "created_at": now_utc,
            }
            if "is_cleared" in tx_columns:
                record["is_cleared"] = True
            if "updated_at" in tx_columns:
                record["updated_at"] = now_utc

            rows_to_insert.append(record)

    if not rows_to_insert:
        return

    table_cols: list[sa.Column[Any]] = [
        sa.column("type", sa.Integer),
        sa.column("amount", sa.Numeric(12, 6)),
        sa.column("currency", sa.String(3)),
        sa.column("advertiser_id", sa.Integer),
        sa.column("reference_id", sa.String(255)),
        sa.column("description", sa.Text),
        sa.column("created_at", sa.DateTime),
    ]
    if "is_cleared" in tx_columns:
        table_cols.append(sa.column("is_cleared", sa.Boolean))
    if "updated_at" in tx_columns:
        table_cols.append(sa.column("updated_at", sa.DateTime))

    tx_table = sa.table("transactions", *table_cols)
    conn.execute(tx_table.insert(), rows_to_insert)


def downgrade() -> None:
    """Intentional non-destructive no-op preserving immutable financial ledger history."""
    # Financial ledger rows created by z5a6b7c8d9e0 are immutable audit records and
    # are intentionally NOT deleted on downgrade. Re-upgrading is idempotent.
    pass
