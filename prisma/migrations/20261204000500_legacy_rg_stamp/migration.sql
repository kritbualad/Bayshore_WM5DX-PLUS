-- Keep legacy Stamp defaults without requiring the old 2022 migration order.
ALTER TABLE "Car" ALTER COLUMN "rgStamp" SET DEFAULT 1;
ALTER TABLE "Car" ALTER COLUMN "stLoseBits" SET DEFAULT 0;
