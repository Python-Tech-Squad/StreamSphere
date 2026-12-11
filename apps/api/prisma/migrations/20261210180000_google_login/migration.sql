-- Google sign-in: accounts created with Google have no password
ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;
ALTER TABLE "User" ADD COLUMN "googleUid" TEXT;
CREATE UNIQUE INDEX "User_googleUid_key" ON "User"("googleUid");
