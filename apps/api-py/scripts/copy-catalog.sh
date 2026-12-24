# Copies the catalog (platforms, genres, people, titles, offers) from the local database into $NEON in one transaction.
# User accounts and watchlists are not copied. Runs inside the Postgres container; see docs/DEPLOY.md step 3.
set -eu
pg_dump -U stream -d streamsphere --data-only --no-owner \
  -t '"Provider"' -t '"Genre"' -t '"Person"' -t '"Title"' -t '"TitleGenre"' -t '"Credit"' -t '"Availability"' \
  | psql "$NEON" -q -v ON_ERROR_STOP=1 --single-transaction > /dev/null
psql "$NEON" -At -c 'SELECT count(*) || '"' titles copied'"' FROM "Title"'
