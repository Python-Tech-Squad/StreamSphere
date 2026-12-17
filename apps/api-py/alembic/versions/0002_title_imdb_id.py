"""Title.imdbId: links titles imported from OMDb (IMDb ids such as tt15327088).

Revision ID: 0002
Revises: 0001
"""

import sqlalchemy as sa

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("Title", sa.Column("imdbId", sa.Text(), nullable=True))
    op.create_index("Title_imdbId_key", "Title", ["imdbId"], unique=True)


def downgrade() -> None:
    op.drop_index("Title_imdbId_key", table_name="Title")
    op.drop_column("Title", "imdbId")
