-- Preserve the legacy rgRegions field as an additive column.
ALTER TABLE "Car" ADD COLUMN IF NOT EXISTS "rgRegions" INTEGER[];
UPDATE "Car" SET "rgRegions" = ARRAY[]::INTEGER[] WHERE "rgRegions" IS NULL;
ALTER TABLE "Car" ALTER COLUMN "rgRegions" SET DEFAULT ARRAY[]::INTEGER[];
ALTER TABLE "Car" ALTER COLUMN "rgRegions" SET NOT NULL;
