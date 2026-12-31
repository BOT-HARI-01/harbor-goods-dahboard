-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('Delivered', 'Shipped', 'Returned', 'Cancelled');

-- CreateTable
CREATE TABLE "orders" (
    "id" SERIAL NOT NULL,
    "order_id" TEXT NOT NULL,
    "ordered_at" TIMESTAMP(0) NOT NULL,
    "channel" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "city" TEXT,
    "units" INTEGER NOT NULL,
    "amount_inr" INTEGER NOT NULL,
    "status" "OrderStatus" NOT NULL,
    "delivered_on" DATE,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "orders_order_id_key" ON "orders"("order_id");

-- CreateIndex
CREATE INDEX "orders_ordered_at_idx" ON "orders"("ordered_at");

-- CreateIndex
CREATE INDEX "orders_channel_ordered_at_idx" ON "orders"("channel", "ordered_at");

-- CreateIndex
CREATE INDEX "orders_category_ordered_at_idx" ON "orders"("category", "ordered_at");

-- CreateIndex
CREATE INDEX "orders_city_ordered_at_idx" ON "orders"("city", "ordered_at");
