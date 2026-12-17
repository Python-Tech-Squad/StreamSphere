"""Baseline: the full schema as of the move from Prisma to SQLAlchemy.

On a new, empty database this creates every table (the SQL files in alembic/sql, applied in order).
On a database that already has the tables (made earlier by Prisma) it changes nothing, so existing
users, titles and watchlists are kept.

Revision ID: 0001
"""

import re
from pathlib import Path

import sqlalchemy as sa

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

SQL_DIR = Path(__file__).resolve().parent.parent / "sql"


def upgrade() -> None:
    bind = op.get_bind()
    if sa.inspect(bind).has_table("User"):
        return  # schema already exists (created by the earlier Prisma migrations)
    for path in sorted(SQL_DIR.glob("*.sql")):
        # One statement at a time: the asyncpg driver runs a single statement per call.
        for statement in re.split(r";\s*(?:\n|$)", path.read_text(encoding="utf-8")):
            if statement.strip():
                bind.exec_driver_sql(statement)


def downgrade() -> None:
    for table in ("SyncLog", "WatchlistItem", "Availability", "Credit", "Person", "TitleGenre", "Genre", "Title",
                  "UserSubscription", "Provider", "UserPreference", "User"):  # fmt: skip
        op.execute(f'DROP TABLE IF EXISTS "{table}" CASCADE')
    for enum in ("WatchStatus", "OfferType", "TitleType", "Role"):
        op.execute(f'DROP TYPE IF EXISTS "{enum}"')
