"""Reconcile advertiser wallet balances with immutable transaction ledger entries.

Revision ID: z5a6b7c8d9e0
Revises: x3y4z5a6b7c8
Create Date: 2026-11-30 17:35:00.000000

Accounting & Safety Design:
- Uses unique revision ID `z5a6b7c8d9e0` chained directly from `x3y4z5a6b7c8`
  (avoiding the `y4z5a6b7c8d9` collision between draft PRs #17 and #18).
- Preserves every `advertisers.balance` column unchanged.
- Computes exact decimal delta per advertiser via arbitrary-precision PostgreSQL
  NUMERIC arithmetic: `delta = balance - COALESCE(SUM(transactions.amount), 0)`.
- Handles BOTH unbacked opening/seeded balances (0 transactions, balance != 0)
  AND drifted ledgers (existing transactions whose sum != balance).
- Inserts `TransactionType.ADJUSTMENT` (6) rows so synthetic reconciliations do
  not fabricate cash `DEPOSIT` (1) rows or trigger PaymentRequest mismatch alerts.
- Splits any `|delta| > 999999.999999` into bounded chunks <= `999999.999999`
  so every row fits safely inside `transactions.amount` (`NUMERIC(12, 6)`).
- Assigns deterministic, auditable `reference_id` values:
  `opening_balance_reconciliation:advertiser:<id>:chunk:<n>`.

Downgrade Behavior:
- Removes ONLY ledger rows inserted by this migration's auditable prefix
  (`reference_id LIKE 'opening_balance_reconciliation:advertiser:%'`).
- Never deletes or alters legitimate DEPOSIT, SPEND, REFUND, PAYOUT, EARNINGS,
  or operator/IVT adjustment transactions.
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "z5a6b7c8d9e0"
down_revision: Union[str, Sequence[str], None] = "x3y4z5a6b7c8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

RECONCILIATION_REF_PREFIX = "opening_balance_reconciliation:advertiser:"
MAX_TX_ABS_AMOUNT = "999999.999999"


def upgrade() -> None:
    """Backfill/reconcile advertiser opening balances & drift into transactions."""
    conn = op.get_bind()
    dialect = conn.dialect.name
    if dialect != "postgresql":
        raise RuntimeError(
            f"Unsupported SQL dialect '{dialect}' for z5a6b7c8d9e0; PostgreSQL NUMERIC/LATERAL is required."
        )

    conn.execute(
        sa.text(
            f"""
            WITH ledger_state AS (
                SELECT
                    a.id AS advertiser_id,
                    (a.balance::numeric - COALESCE(SUM(t.amount::numeric), 0::numeric)) AS delta,
                    COALESCE(
                        COUNT(*) FILTER (
                            WHERE t.reference_id LIKE '{RECONCILIATION_REF_PREFIX}' || a.id::text || ':chunk:%'
                        ),
                        0
                    )::integer AS existing_chunks
                FROM advertisers AS a
                LEFT JOIN transactions AS t
                    ON t.advertiser_id = a.id
                GROUP BY a.id, a.balance
                HAVING (a.balance::numeric - COALESCE(SUM(t.amount::numeric), 0::numeric)) <> 0::numeric
            )
            INSERT INTO transactions (
                type,
                amount,
                currency,
                advertiser_id,
                reference_id,
                is_cleared,
                description
            )
            SELECT
                6,
                (
                    CASE WHEN ls.delta < 0 THEN -1::numeric ELSE 1::numeric END
                    * LEAST(
                        {MAX_TX_ABS_AMOUNT}::numeric,
                        ABS(ls.delta) - (chunks.entry_no::numeric * {MAX_TX_ABS_AMOUNT}::numeric)
                    )
                )::numeric(12, 6),
                'INR',
                ls.advertiser_id,
                '{RECONCILIATION_REF_PREFIX}'
                    || ls.advertiser_id::text
                    || ':chunk:'
                    || (ls.existing_chunks + chunks.entry_no)::text,
                true,
                'Opening balance & wallet-to-ledger reconciliation adjustment (revision z5a6b7c8d9e0)'
            FROM ledger_state AS ls
            CROSS JOIN LATERAL generate_series(
                0,
                CEIL(ABS(ls.delta) / {MAX_TX_ABS_AMOUNT}::numeric)::integer - 1
            ) AS chunks(entry_no)
            WHERE LEAST(
                {MAX_TX_ABS_AMOUNT}::numeric,
                ABS(ls.delta) - (chunks.entry_no::numeric * {MAX_TX_ABS_AMOUNT}::numeric)
            ) > 0::numeric
            """
        )
    )


def downgrade() -> None:
    """Remove only rows created by revision z5a6b7c8d9e0, preserving all other ledger history."""
    conn = op.get_bind()
    conn.execute(
        sa.text(
            f"""
            DELETE FROM transactions
            WHERE reference_id LIKE '{RECONCILIATION_REF_PREFIX}%'
            """
        )
    )
