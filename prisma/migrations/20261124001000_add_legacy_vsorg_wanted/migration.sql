-- Legacy-compatible VS ORG score and wanted/hostage state.
CREATE TABLE "GhostExpedition" (
    "dbId" SERIAL NOT NULL,
    "carId" INTEGER NOT NULL,
    "ghostExpeditionId" INTEGER NOT NULL,
    "sugorokuPoint" INTEGER NOT NULL DEFAULT 0,
    "earnedScore" INTEGER NOT NULL DEFAULT 0,
    "score" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "GhostExpedition_pkey" PRIMARY KEY ("dbId")
);
CREATE UNIQUE INDEX "GhostExpedition_ghostExpeditionId_carId_key"
    ON "GhostExpedition"("ghostExpeditionId", "carId");
ALTER TABLE "GhostExpedition" ADD CONSTRAINT "GhostExpedition_carId_fkey"
    FOREIGN KEY ("carId") REFERENCES "Car"("carId") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "GhostExpeditionWantedCar" (
    "dbId" SERIAL NOT NULL,
    "carId" INTEGER NOT NULL,
    "bonus" INTEGER NOT NULL DEFAULT 0,
    "numOfHostages" INTEGER NOT NULL DEFAULT 1,
    "defeatedMeCount" INTEGER NOT NULL DEFAULT 1,
    "hostage" INTEGER,
    "ghostExpeditionId" INTEGER NOT NULL DEFAULT 1,
    "area" INTEGER NOT NULL DEFAULT 0,
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "lockTime" INTEGER NOT NULL DEFAULT 0,
    "challengerCarId" INTEGER,
    CONSTRAINT "GhostExpeditionWantedCar_pkey" PRIMARY KEY ("dbId")
);
ALTER TABLE "GhostExpeditionWantedCar" ADD CONSTRAINT "GhostExpeditionWantedCar_carId_fkey"
    FOREIGN KEY ("carId") REFERENCES "Car"("carId") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "GhostExpeditionWantedCar_event_area_idx"
    ON "GhostExpeditionWantedCar"("ghostExpeditionId", "area");
