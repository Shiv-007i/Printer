-- Queue order (README §8.1): monotonic, safe under concurrency, never reused.
-- Gaps from rolled-back transactions are fine; positions are counted, never read from it.
CREATE SEQUENCE "queue_seq" AS BIGINT START 1;

-- Human-friendly job references: CP-0001, CP-0002, ...
CREATE SEQUENCE "job_ref_seq" AS BIGINT START 1;

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('STUDENT', 'OPERATOR');

-- CreateEnum
CREATE TYPE "UploadStatus" AS ENUM ('STAGED', 'USED', 'EXPIRED', 'DELETED');

-- CreateEnum
CREATE TYPE "ColourMode" AS ENUM ('BW', 'COLOUR');

-- CreateEnum
CREATE TYPE "Sides" AS ENUM ('SINGLE', 'DOUBLE');

-- CreateEnum
CREATE TYPE "PricingBasis" AS ENUM ('PER_SIDE', 'PER_SHEET');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('QUEUED', 'PRINTING', 'READY', 'COLLECTED', 'ON_HOLD', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "college_directory" (
    "roll_number" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "college_directory_pkey" PRIMARY KEY ("roll_number")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "roll_number" TEXT,
    "role" "Role" NOT NULL DEFAULT 'STUDENT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "printers" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "bw_ppm" INTEGER NOT NULL,
    "colour_ppm" INTEGER,
    "colour_supported" BOOLEAN NOT NULL,
    "duplex_supported" BOOLEAN NOT NULL,
    "duplex_multiplier" DECIMAL(4,2) NOT NULL DEFAULT 1.3,
    "handling_overhead_seconds" INTEGER NOT NULL,
    "paper_capacity_sheets" INTEGER NOT NULL,
    "paper_remaining_sheets" INTEGER NOT NULL,
    "paper_reload_seconds" INTEGER NOT NULL,
    "is_paused" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "printers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "is_open" BOOLEAN NOT NULL DEFAULT true,
    "closed_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shop_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_config" (
    "id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "basis" "PricingBasis" NOT NULL DEFAULT 'PER_SIDE',
    "bw_rate_paise" INTEGER NOT NULL,
    "colour_rate_paise" INTEGER NOT NULL,
    "minimum_charge_paise" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pricing_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "uploads" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "original_filename" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "page_count" INTEGER NOT NULL,
    "status" "UploadStatus" NOT NULL DEFAULT 'STAGED',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "uploads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "upload_id" UUID NOT NULL,
    "page_list" INTEGER[],
    "copies" INTEGER NOT NULL,
    "colour_mode" "ColourMode" NOT NULL,
    "sides" "Sides" NOT NULL,
    "selected_pages" INTEGER NOT NULL,
    "billable_units" INTEGER NOT NULL,
    "sheets" INTEGER NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "pricing_version" INTEGER NOT NULL,
    "final_storage_key" TEXT,
    "eta_min_seconds" INTEGER,
    "eta_max_seconds" INTEGER,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "print_jobs" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "quote_id" UUID NOT NULL,
    "printer_id" UUID NOT NULL,
    "job_reference" TEXT NOT NULL DEFAULT ('CP-'::text || lpad((nextval('job_ref_seq'::regclass))::text, 4, '0'::text)),
    "pickup_token" TEXT NOT NULL,
    "queue_sequence" BIGINT NOT NULL,
    "queue_entered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "JobStatus" NOT NULL DEFAULT 'QUEUED',
    "hold_reason" TEXT,
    "student_message" TEXT,
    "staff_note" TEXT,
    "final_storage_key" TEXT,
    "selected_pages" INTEGER NOT NULL,
    "copies" INTEGER NOT NULL,
    "colour_mode" "ColourMode" NOT NULL,
    "sides" "Sides" NOT NULL,
    "estimated_service_seconds" INTEGER NOT NULL,
    "started_at" TIMESTAMP(3),
    "ready_at" TIMESTAMP(3),
    "collected_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "print_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_events" (
    "id" UUID NOT NULL,
    "job_id" UUID,
    "actor_user_id" UUID,
    "type" TEXT NOT NULL,
    "from_status" "JobStatus",
    "to_status" "JobStatus",
    "reason" TEXT,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "sid" VARCHAR NOT NULL,
    "sess" JSON NOT NULL,
    "expire" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
);

-- CreateIndex
CREATE UNIQUE INDEX "college_directory_email_key" ON "college_directory"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_roll_number_key" ON "users"("roll_number");

-- CreateIndex
CREATE UNIQUE INDEX "pricing_config_version_key" ON "pricing_config"("version");

-- CreateIndex
CREATE UNIQUE INDEX "uploads_storage_key_key" ON "uploads"("storage_key");

-- CreateIndex
CREATE INDEX "uploads_user_id_idx" ON "uploads"("user_id");

-- CreateIndex
CREATE INDEX "quotes_user_id_idx" ON "quotes"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "print_jobs_quote_id_key" ON "print_jobs"("quote_id");

-- CreateIndex
CREATE UNIQUE INDEX "print_jobs_job_reference_key" ON "print_jobs"("job_reference");

-- CreateIndex
CREATE UNIQUE INDEX "print_jobs_pickup_token_key" ON "print_jobs"("pickup_token");

-- CreateIndex
CREATE UNIQUE INDEX "print_jobs_queue_sequence_key" ON "print_jobs"("queue_sequence");

-- CreateIndex
CREATE INDEX "print_jobs_printer_id_status_queue_sequence_idx" ON "print_jobs"("printer_id", "status", "queue_sequence");

-- CreateIndex
CREATE INDEX "print_jobs_user_id_idx" ON "print_jobs"("user_id");

-- CreateIndex
CREATE INDEX "audit_events_job_id_idx" ON "audit_events"("job_id");

-- CreateIndex
CREATE INDEX "IDX_session_expire" ON "session"("expire");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_roll_number_fkey" FOREIGN KEY ("roll_number") REFERENCES "college_directory"("roll_number") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_upload_id_fkey" FOREIGN KEY ("upload_id") REFERENCES "uploads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_jobs" ADD CONSTRAINT "print_jobs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_jobs" ADD CONSTRAINT "print_jobs_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_jobs" ADD CONSTRAINT "print_jobs_printer_id_fkey" FOREIGN KEY ("printer_id") REFERENCES "printers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "print_jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- At most one job PRINTING per printer at a time (README §7.3).
CREATE UNIQUE INDEX "print_jobs_one_printing_per_printer"
  ON "print_jobs" ("printer_id") WHERE "status" = 'PRINTING';
