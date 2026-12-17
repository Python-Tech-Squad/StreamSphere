-- AlterTable
ALTER TABLE "Provider" ADD COLUMN     "tvmazeId" INTEGER,
ALTER COLUMN "tmdbId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Title" ADD COLUMN     "tvmazeId" INTEGER,
ALTER COLUMN "tmdbId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Person" ADD COLUMN     "tvmazeId" INTEGER,
ALTER COLUMN "tmdbId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Provider_tvmazeId_key" ON "Provider"("tvmazeId");

-- CreateIndex
CREATE UNIQUE INDEX "Title_tvmazeId_key" ON "Title"("tvmazeId");

-- CreateIndex
CREATE UNIQUE INDEX "Person_tvmazeId_key" ON "Person"("tvmazeId");

