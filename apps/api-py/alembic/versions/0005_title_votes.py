"""Title.votes: how many people rated a title, so "Top rated" can skip scores from a handful of votes.

Also joins movies and series that OMDb and TMDB each imported: the TMDB row stays, because it has the streaming apps.

Revision ID: 0005
Revises: 0004
"""

import sqlalchemy as sa

from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

# OMDb rows (no other source) that have a TMDB copy: same type, same name, same year.
TWINS = """
CREATE TEMPORARY TABLE twin ON COMMIT DROP AS
SELECT DISTINCT ON (o.id) o.id AS drop_id, t.id AS keep_id, o."imdbId" AS imdb_id, o.votes
FROM "Title" o
JOIN "Title" t ON t.type = o.type AND lower(t.name) = lower(o.name)
  AND date_part('year', t."releaseDate") = date_part('year', o."releaseDate")
WHERE o."imdbId" IS NOT NULL AND o."tmdbId" IS NULL AND o."tvmazeId" IS NULL
  AND t."tmdbId" IS NOT NULL AND t."imdbId" IS NULL
ORDER BY o.id, t.popularity DESC
"""


def upgrade() -> None:
    op.add_column("Title", sa.Column("votes", sa.Integer, nullable=True))
    # OMDb popularity was stored as votes / 2000, up to 100.
    op.execute(
        'UPDATE "Title" SET votes = round(popularity * 2000) '
        'WHERE "imdbId" IS NOT NULL AND "tmdbId" IS NULL AND "tvmazeId" IS NULL'
    )
    op.execute(TWINS)
    # Two OMDb rows with one TMDB copy are really two titles; keep the better known one as the twin.
    op.execute("DELETE FROM twin a USING twin b WHERE a.keep_id = b.keep_id AND (a.votes, a.drop_id) < (b.votes, b.drop_id)")
    op.execute(
        'UPDATE "WatchlistItem" w SET "titleId" = twin.keep_id FROM twin WHERE w."titleId" = twin.drop_id AND NOT EXISTS '
        '(SELECT 1 FROM "WatchlistItem" x WHERE x."userId" = w."userId" AND x."titleId" = twin.keep_id)'
    )
    op.execute('DELETE FROM "Title" USING twin WHERE "Title".id = twin.drop_id')
    op.execute(
        'UPDATE "Title" SET "imdbId" = twin.imdb_id, votes = coalesce("Title".votes, twin.votes) '
        'FROM twin WHERE "Title".id = twin.keep_id'
    )


def downgrade() -> None:
    op.drop_column("Title", "votes")
