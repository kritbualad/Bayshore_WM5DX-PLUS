ALTER TABLE "User" ADD COLUMN "receivedNumOfItems" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Car" ADD COLUMN "windowStickerString" TEXT NOT NULL DEFAULT '';
ALTER TABLE "OCMGhostBattleRecord" ADD COLUMN "playedShopName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "OCMGhostBattleRecord" ADD COLUMN "playedAt" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "GhostRegisteredFromTerminal" (
    "dbId" SERIAL NOT NULL,
    "carId" INTEGER NOT NULL,
    "competitionId" INTEGER NOT NULL,
    "opponentCarId" INTEGER NOT NULL,
    CONSTRAINT "GhostRegisteredFromTerminal_pkey" PRIMARY KEY ("dbId")
);

CREATE INDEX "GhostRegisteredFromTerminal_carId_idx" ON "GhostRegisteredFromTerminal"("carId");
