"""Review: one public review of StreamSphere per user.

Revision ID: 0004
Revises: 0003
"""

import sqlalchemy as sa

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "Review",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column("userId", sa.Text, sa.ForeignKey("User.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("rating", sa.Integer, nullable=False),
        sa.Column("text", sa.Text, nullable=False),
        sa.Column("createdAt", sa.DateTime(timezone=False), nullable=False),
        sa.Column("updatedAt", sa.DateTime(timezone=False), nullable=False),
        sa.CheckConstraint('"rating" BETWEEN 1 AND 5', name="Review_rating_check"),
    )


def downgrade() -> None:
    op.drop_table("Review")
