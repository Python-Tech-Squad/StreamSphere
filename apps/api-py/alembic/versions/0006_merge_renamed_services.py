"""One entry per service in India: Disney+, Disney+ Hotstar, Hotstar and JioCinema are JioHotstar now, SonyLIV was listed twice.

Titles and people's saved services move to the entry that stays. Where that entry is missing, nothing changes.

Revision ID: 0006
Revises: 0005
"""

from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None

MOVED = """
CREATE TEMPORARY TABLE moved ON COMMIT DROP AS
SELECT DISTINCT ON (o.id) o.id AS drop_id, k.id AS keep_id
FROM (VALUES ('disney+', 'jiohotstar'), ('disney+ hotstar', 'jiohotstar'), ('hotstar', 'jiohotstar'),
             ('jiocinema', 'jiohotstar'), ('sonyliv', 'sony liv')) AS names (old, new)
JOIN "Provider" o ON lower(trim(o.name)) = names.old
JOIN "Provider" k ON lower(trim(k.name)) = names.new
ORDER BY o.id, k.priority, k.id
"""


def upgrade() -> None:
    op.execute(MOVED)
    op.execute(
        'INSERT INTO "Availability" ("titleId", "providerId", region, "offerType", "firstSeen", "lastSeen") '
        'SELECT a."titleId", moved.keep_id, a.region, a."offerType", a."firstSeen", a."lastSeen" '
        'FROM "Availability" a JOIN moved ON a."providerId" = moved.drop_id ON CONFLICT DO NOTHING'
    )
    op.execute(
        'INSERT INTO "UserSubscription" ("userId", "providerId", "monthlyCost") '
        'SELECT s."userId", moved.keep_id, s."monthlyCost" '
        'FROM "UserSubscription" s JOIN moved ON s."providerId" = moved.drop_id ON CONFLICT DO NOTHING'
    )
    op.execute('DELETE FROM "Availability" USING moved WHERE "providerId" = moved.drop_id')
    op.execute('DELETE FROM "UserSubscription" USING moved WHERE "providerId" = moved.drop_id')
    op.execute('DELETE FROM "Provider" USING moved WHERE "Provider".id = moved.drop_id')


def downgrade() -> None:
    pass  # the old entries were duplicates; the rows that moved stay correct
