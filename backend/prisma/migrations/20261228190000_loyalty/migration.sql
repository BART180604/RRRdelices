-- CreateTable
CREATE TABLE "loyalty_account" (
    "id" UUID NOT NULL,
    "customer_account_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "loyalty_account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loyalty_transaction" (
    "id" UUID NOT NULL,
    "loyalty_account_id" UUID NOT NULL,
    "order_id" UUID,
    "type" TEXT NOT NULL,
    "points_delta" INTEGER NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loyalty_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "loyalty_account_customer_account_id_key" ON "loyalty_account"("customer_account_id");

-- CreateIndex
CREATE UNIQUE INDEX "loyalty_transaction_loyalty_account_id_order_id_type_key" ON "loyalty_transaction"("loyalty_account_id", "order_id", "type");

-- CreateIndex
CREATE INDEX "loyalty_transaction_loyalty_account_id_created_at_idx" ON "loyalty_transaction"("loyalty_account_id", "created_at");

-- CreateIndex
CREATE INDEX "loyalty_transaction_order_id_idx" ON "loyalty_transaction"("order_id");

-- AddForeignKey
ALTER TABLE "loyalty_account" ADD CONSTRAINT "loyalty_account_customer_account_id_fkey" FOREIGN KEY ("customer_account_id") REFERENCES "customer_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_transaction" ADD CONSTRAINT "loyalty_transaction_loyalty_account_id_fkey" FOREIGN KEY ("loyalty_account_id") REFERENCES "loyalty_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
