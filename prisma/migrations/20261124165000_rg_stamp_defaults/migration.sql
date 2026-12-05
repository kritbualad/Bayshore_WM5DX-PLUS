-- Keep WMMT 5DX+ Stamp fields compatible with the legacy rg_stamp migration.
-- This is additive and does not rewrite the existing migration history.
ALTER TABLE "Car" ALTER COLUMN "rgStamp" SET DEFAULT 1;
ALTER TABLE "Car" ALTER COLUMN "stLoseBits" SET DEFAULT 0;
