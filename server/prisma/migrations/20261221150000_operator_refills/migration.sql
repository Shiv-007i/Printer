-- The operator refills paper by hand now; remember when each tray ran empty.
ALTER TABLE "printers" ADD COLUMN "paper_out_at" TIMESTAMP(3);
