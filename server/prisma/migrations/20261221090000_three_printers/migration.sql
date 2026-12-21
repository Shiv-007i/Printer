-- Three printers share one queue. A job is queued without a printer and gets one when a
-- printer comes free and takes it (lowest queue_sequence first).

-- Printers get a stable code so the seed can update them in place.
ALTER TABLE "printers" ADD COLUMN "code" TEXT;
UPDATE "printers" SET "code" = 'hp-laser-108w' WHERE "model" = 'HP Laser 108w' AND "code" IS NULL;
UPDATE "printers" SET "code" = 'printer-' || "id"::text WHERE "code" IS NULL;
ALTER TABLE "printers" ALTER COLUMN "code" SET NOT NULL;
CREATE UNIQUE INDEX "printers_code_key" ON "printers"("code");

-- Queued jobs have no printer yet.
ALTER TABLE "print_jobs" ALTER COLUMN "printer_id" DROP NOT NULL;

-- Finds the next job for whichever printer comes free.
CREATE INDEX "print_jobs_status_queue_sequence_idx" ON "print_jobs"("status", "queue_sequence");
