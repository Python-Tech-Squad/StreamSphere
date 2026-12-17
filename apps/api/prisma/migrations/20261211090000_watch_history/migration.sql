-- Watch history: when an item last changed and when it was marked watched
ALTER TABLE "WatchlistItem" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "WatchlistItem" ADD COLUMN "watchedAt" TIMESTAMP(3);
UPDATE "WatchlistItem" SET "watchedAt" = "addedAt" WHERE "status" = 'WATCHED';
CREATE INDEX "WatchlistItem_userId_watchedAt_idx" ON "WatchlistItem"("userId", "watchedAt");
