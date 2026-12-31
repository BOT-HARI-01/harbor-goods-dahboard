-- CreateTable
CREATE TABLE "import_reports" (
    "id" INTEGER NOT NULL,
    "source_rows" INTEGER NOT NULL,
    "imported_orders" INTEGER NOT NULL,
    "duplicate_rows" INTEGER NOT NULL,
    "blank_city_orders" INTEGER NOT NULL,
    "imported_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_reports_pkey" PRIMARY KEY ("id")
);
