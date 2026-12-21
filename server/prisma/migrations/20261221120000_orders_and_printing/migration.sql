-- Orders with several PDFs, the printer a student picks, print progress, paper reloads and a
-- demo-speed switch. No quotes or jobs existed before this, so the dropped columns held no data.

-- DropForeignKey
ALTER TABLE "quotes" DROP CONSTRAINT "quotes_upload_id_fkey";

-- AlterTable
ALTER TABLE "print_jobs" DROP COLUMN "copies",
DROP COLUMN "selected_pages",
ADD COLUMN     "requested_printer_id" UUID,
ADD COLUMN     "sheets_printed" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "total_sheets" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "printers" ADD COLUMN     "reloading_until" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "quotes" DROP COLUMN "copies",
DROP COLUMN "page_list",
DROP COLUMN "selected_pages",
DROP COLUMN "upload_id",
ADD COLUMN     "subtotal_paise" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "shop_settings" ADD COLUMN     "demo_speed" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "quote_items" (
    "id" UUID NOT NULL,
    "quote_id" UUID NOT NULL,
    "upload_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "page_list" INTEGER[],
    "copies" INTEGER NOT NULL,
    "selected_pages" INTEGER NOT NULL,
    "billable_units" INTEGER NOT NULL,
    "sheets" INTEGER NOT NULL,
    "subtotal_paise" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quote_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "quote_items_quote_id_position_key" ON "quote_items"("quote_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "quote_items_quote_id_upload_id_key" ON "quote_items"("quote_id", "upload_id");

-- AddForeignKey
ALTER TABLE "quote_items" ADD CONSTRAINT "quote_items_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_items" ADD CONSTRAINT "quote_items_upload_id_fkey" FOREIGN KEY ("upload_id") REFERENCES "uploads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_jobs" ADD CONSTRAINT "print_jobs_requested_printer_id_fkey" FOREIGN KEY ("requested_printer_id") REFERENCES "printers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Progress can never pass the job size, and money is never negative.
ALTER TABLE "print_jobs" ADD CONSTRAINT "print_jobs_sheets_printed_check" CHECK ("sheets_printed" >= 0 AND "sheets_printed" <= "total_sheets");
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_amount_paise_check" CHECK ("amount_paise" >= 0);
