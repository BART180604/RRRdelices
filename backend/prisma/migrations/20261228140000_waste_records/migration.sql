CREATE TABLE "waste_record" (
    "id" UUID NOT NULL,
    "product_id" UUID,
    "product_name_snapshot" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "recorded_by_staff_user_id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,

    CONSTRAINT "waste_record_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "waste_record_quantity_check" CHECK ("quantity" > 0),
    CONSTRAINT "waste_record_reason_check"
        CHECK ("reason" IN (
            'SPOILAGE',
            'UNSOLD',
            'PREPARATION_ERROR',
            'DAMAGED',
            'QUALITY_ISSUE',
            'OTHER'
        ))
);

CREATE INDEX "waste_record_occurred_at_idx"
    ON "waste_record"("occurred_at" DESC);
CREATE INDEX "waste_record_product_id_idx"
    ON "waste_record"("product_id");

ALTER TABLE "waste_record"
    ADD CONSTRAINT "waste_record_product_id_fkey"
    FOREIGN KEY ("product_id") REFERENCES "product"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "waste_record"
    ADD CONSTRAINT "waste_record_recorded_by_staff_user_id_fkey"
    FOREIGN KEY ("recorded_by_staff_user_id") REFERENCES "staff_user"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
