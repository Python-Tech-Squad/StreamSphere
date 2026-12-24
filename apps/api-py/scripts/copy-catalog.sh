# Replaces the catalog in $NEON (platforms, genres, people, titles, offers) with the local one, in one transaction.
# User accounts are not copied. Stops without changing anything if $NEON already has watchlists or subscriptions.
# Runs inside the Postgres container; see docs/DEPLOY.md step 3.
set -eu
TABLES='"Provider","Genre","Person","Title","TitleGenre","Credit","Availability"'
used=$(psql "$NEON" -At -c 'SELECT (SELECT count(*) FROM "WatchlistItem") + (SELECT count(*) FROM "UserSubscription")')
if [ "$used" != 0 ]; then
  echo "Stopped: the target already has watchlists or subscriptions, which replacing the catalog would delete."
  exit 1
fi
{
  echo "SET client_min_messages TO warning; BEGIN; TRUNCATE $TABLES CASCADE;"
  pg_dump -U stream -d streamsphere --data-only --no-owner \
    -t '"Provider"' -t '"Genre"' -t '"Person"' -t '"Title"' -t '"TitleGenre"' -t '"Credit"' -t '"Availability"'
  echo "COMMIT;"
} | psql "$NEON" -q -v ON_ERROR_STOP=1 > /dev/null
psql "$NEON" -At -c 'SELECT count(*) || '"' titles copied'"' FROM "Title"'
