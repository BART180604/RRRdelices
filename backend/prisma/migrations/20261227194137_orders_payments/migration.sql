-- AlterTable
ALTER TABLE "audit_log" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "customer_account" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "otp_challenge" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "permission" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "refresh_session" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "restaurant_config" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "role" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "staff_user" ALTER COLUMN "id" DROP DEFAULT;

-- CreateTable
CREATE TABLE "category" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product" (
    "id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "base_price_xof" BIGINT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL,
    "description" TEXT,
    "image_url" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_option_group" (
    "id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "min_select" INTEGER NOT NULL,
    "max_select" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "product_option_group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_option" (
    "id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "price_delta_xof" BIGINT NOT NULL DEFAULT 0,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL,

    CONSTRAINT "product_option_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_zone" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "delivery_fee_xof" BIGINT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "delivery_zone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guest_order_session" (
    "id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "token_key_version" SMALLINT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),

    CONSTRAINT "guest_order_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_record" (
    "id" UUID NOT NULL,
    "operation" TEXT NOT NULL,
    "actor_scope" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "response_json" JSONB,
    "resource_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "idempotency_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order" (
    "id" UUID NOT NULL,
    "reference_code" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "fulfillment_mode" TEXT NOT NULL,
    "customer_name" TEXT NOT NULL,
    "customer_phone" TEXT NOT NULL,
    "customer_email" TEXT,
    "subtotal_xof" BIGINT NOT NULL,
    "delivery_fee_xof" BIGINT NOT NULL,
    "discount_xof" BIGINT NOT NULL DEFAULT 0,
    "total_xof" BIGINT NOT NULL,
    "source" TEXT NOT NULL,
    "customer_account_id" UUID,
    "guest_session_id" UUID,
    "notes" TEXT,
    "pickup_instructions" TEXT,
    "placed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "cancelled_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_item" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "product_id" UUID,
    "product_name_snapshot" TEXT NOT NULL,
    "unit_price_xof" BIGINT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "line_total_xof" BIGINT NOT NULL,
    "notes" TEXT,

    CONSTRAINT "order_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_item_option" (
    "id" UUID NOT NULL,
    "order_item_id" UUID NOT NULL,
    "product_option_id" UUID,
    "option_group_name_snapshot" TEXT NOT NULL,
    "option_name_snapshot" TEXT NOT NULL,
    "price_delta_xof" BIGINT NOT NULL,

    CONSTRAINT "order_item_option_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_status_history" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "from_status" TEXT,
    "to_status" TEXT NOT NULL,
    "changed_by_system" BOOLEAN NOT NULL DEFAULT false,
    "changed_by_staff_user_id" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_tracking_token" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "token_key_version" SMALLINT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "created_by_guest_session_id" UUID,
    "created_by_staff_user_id" UUID,

    CONSTRAINT "order_tracking_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "address_line" TEXT NOT NULL,
    "zone" TEXT,
    "instructions" TEXT,
    "assigned_to_staff_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dispatched_at" TIMESTAMPTZ(6),
    "delivered_at" TIMESTAMPTZ(6),
    "failed_at" TIMESTAMPTZ(6),

    CONSTRAINT "delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "amount_xof" BIGINT NOT NULL,
    "origin_payment_id" UUID,
    "method" TEXT NOT NULL,
    "is_manual_confirmation" BOOLEAN NOT NULL DEFAULT false,
    "recorded_by_staff_user_id" UUID,
    "confirmed_at" TIMESTAMPTZ(6),
    "evidence" TEXT,
    "reason" TEXT,
    "notes" TEXT,
    "provider" TEXT,
    "provider_reference" TEXT,
    "provider_evidence_json" JSONB,
    "provider_event_id" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "category_slug_key" ON "category"("slug");

-- CreateIndex
CREATE INDEX "category_is_active_position_idx" ON "category"("is_active", "position");

-- CreateIndex
CREATE UNIQUE INDEX "product_slug_key" ON "product"("slug");

-- CreateIndex
CREATE INDEX "product_category_id_is_active_is_available_position_idx" ON "product"("category_id", "is_active", "is_available", "position");

-- CreateIndex
CREATE INDEX "product_option_group_product_id_position_idx" ON "product_option_group"("product_id", "position");

-- CreateIndex
CREATE INDEX "product_option_group_id_position_idx" ON "product_option"("group_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_zone_code_key" ON "delivery_zone"("code");

-- CreateIndex
CREATE UNIQUE INDEX "guest_order_session_token_hash_key" ON "guest_order_session"("token_hash");

-- CreateIndex
CREATE INDEX "guest_order_session_expires_at_idx" ON "guest_order_session"("expires_at");

-- CreateIndex
CREATE INDEX "idempotency_record_created_at_idx" ON "idempotency_record"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_record_operation_actor_scope_key_key" ON "idempotency_record"("operation", "actor_scope", "key");

-- CreateIndex
CREATE UNIQUE INDEX "order_reference_code_key" ON "order"("reference_code");

-- CreateIndex
CREATE INDEX "order_status_placed_at_idx" ON "order"("status", "placed_at");

-- CreateIndex
CREATE INDEX "order_customer_account_id_idx" ON "order"("customer_account_id");

-- CreateIndex
CREATE INDEX "order_guest_session_id_idx" ON "order"("guest_session_id");

-- CreateIndex
CREATE INDEX "order_customer_phone_idx" ON "order"("customer_phone");

-- CreateIndex
CREATE INDEX "order_placed_at_idx" ON "order"("placed_at");

-- CreateIndex
CREATE INDEX "order_item_order_id_idx" ON "order_item"("order_id");

-- CreateIndex
CREATE INDEX "order_item_product_id_idx" ON "order_item"("product_id");

-- CreateIndex
CREATE INDEX "order_item_option_order_item_id_idx" ON "order_item_option"("order_item_id");

-- CreateIndex
CREATE INDEX "order_status_history_order_id_created_at_idx" ON "order_status_history"("order_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "order_tracking_token_token_hash_key" ON "order_tracking_token"("token_hash");

-- CreateIndex
CREATE INDEX "order_tracking_token_order_id_created_at_idx" ON "order_tracking_token"("order_id", "created_at");

-- CreateIndex
CREATE INDEX "order_tracking_token_expires_at_idx" ON "order_tracking_token"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_order_id_key" ON "delivery"("order_id");

-- CreateIndex
CREATE INDEX "delivery_status_idx" ON "delivery"("status");

-- CreateIndex
CREATE INDEX "delivery_assigned_to_staff_user_id_idx" ON "delivery"("assigned_to_staff_user_id");

-- CreateIndex
CREATE INDEX "payment_order_id_created_at_idx" ON "payment"("order_id", "created_at");

-- CreateIndex
CREATE INDEX "payment_kind_idx" ON "payment"("kind");

-- CreateIndex
CREATE UNIQUE INDEX "payment_id_order_id_key" ON "payment"("id", "order_id");

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_option_group" ADD CONSTRAINT "product_option_group_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_option" ADD CONSTRAINT "product_option_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "product_option_group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_customer_account_id_fkey" FOREIGN KEY ("customer_account_id") REFERENCES "customer_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_guest_session_id_fkey" FOREIGN KEY ("guest_session_id") REFERENCES "guest_order_session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_item_option" ADD CONSTRAINT "order_item_option_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_item_option" ADD CONSTRAINT "order_item_option_product_option_id_fkey" FOREIGN KEY ("product_option_id") REFERENCES "product_option"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_changed_by_staff_user_id_fkey" FOREIGN KEY ("changed_by_staff_user_id") REFERENCES "staff_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_tracking_token" ADD CONSTRAINT "order_tracking_token_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_tracking_token" ADD CONSTRAINT "order_tracking_token_created_by_guest_session_id_fkey" FOREIGN KEY ("created_by_guest_session_id") REFERENCES "guest_order_session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_tracking_token" ADD CONSTRAINT "order_tracking_token_created_by_staff_user_id_fkey" FOREIGN KEY ("created_by_staff_user_id") REFERENCES "staff_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery" ADD CONSTRAINT "delivery_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "delivery" ADD CONSTRAINT "delivery_assigned_to_staff_user_id_fkey" FOREIGN KEY ("assigned_to_staff_user_id") REFERENCES "staff_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_recorded_by_staff_user_id_fkey" FOREIGN KEY ("recorded_by_staff_user_id") REFERENCES "staff_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================================
-- CONTRAINTES SQL PERSONNALISÉES (C1–C25, DATA_MODEL.md §3.6–3.17)
-- Aucune donnée commerciale semée : catalogue et zones restent vides.
-- ============================================================================

-- Catalogue
ALTER TABLE "product"
    ADD CONSTRAINT "product_base_price_xof_check" CHECK ("base_price_xof" >= 0);
ALTER TABLE "product_option_group"
    ADD CONSTRAINT "product_option_group_select_check"
    CHECK ("min_select" >= 0 AND "min_select" <= "max_select");
ALTER TABLE "product_option"
    ADD CONSTRAINT "product_option_price_delta_xof_check" CHECK ("price_delta_xof" >= 0);
ALTER TABLE "delivery_zone"
    ADD CONSTRAINT "delivery_zone_fee_xof_check" CHECK ("delivery_fee_xof" >= 0);

-- Identité invité et idempotence durable
ALTER TABLE "guest_order_session"
    ADD CONSTRAINT "guest_order_session_expiry_check" CHECK ("expires_at" > "created_at"),
    ADD CONSTRAINT "guest_order_session_revocation_check"
    CHECK ("revoked_at" IS NULL OR "revoked_at" >= "created_at"),
    ADD CONSTRAINT "guest_order_session_key_version_check" CHECK ("token_key_version" > 0);
ALTER TABLE "idempotency_record"
    ADD CONSTRAINT "idempotency_record_status_check"
    CHECK ("status" IN ('IN_PROGRESS', 'SUCCEEDED', 'FAILED')),
    ADD CONSTRAINT "idempotency_record_completion_check"
    CHECK ("status" <> 'SUCCEEDED' OR "completed_at" IS NOT NULL),
    ADD CONSTRAINT "idempotency_record_in_progress_check"
    CHECK ("status" <> 'IN_PROGRESS' OR ("response_json" IS NULL AND "completed_at" IS NULL));

-- Commande et instantanés
ALTER TABLE "order"
    ADD CONSTRAINT "order_status_check"
    CHECK ("status" IN ('PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED')),
    ADD CONSTRAINT "order_fulfillment_mode_check"
    CHECK ("fulfillment_mode" IN ('PICKUP', 'DELIVERY')),
    ADD CONSTRAINT "order_source_check"
    CHECK ("source" IN ('WEB', 'MOBILE', 'WHATSAPP_MANUAL', 'PHONE_MANUAL')),
    ADD CONSTRAINT "order_amounts_check"
    CHECK ("subtotal_xof" >= 0 AND "delivery_fee_xof" >= 0 AND "discount_xof" >= 0 AND "total_xof" >= 0),
    ADD CONSTRAINT "order_total_formula_check"
    CHECK ("total_xof" = "subtotal_xof" + "delivery_fee_xof" - "discount_xof"),
    ADD CONSTRAINT "order_pickup_no_fee_check"
    CHECK ("fulfillment_mode" <> 'PICKUP' OR "delivery_fee_xof" = 0),
    ADD CONSTRAINT "order_single_identity_check"
    CHECK (NOT ("customer_account_id" IS NOT NULL AND "guest_session_id" IS NOT NULL));

ALTER TABLE "order_item"
    ADD CONSTRAINT "order_item_quantity_check" CHECK ("quantity" > 0),
    ADD CONSTRAINT "order_item_unit_price_check" CHECK ("unit_price_xof" >= 0),
    ADD CONSTRAINT "order_item_line_total_check" CHECK ("line_total_xof" >= 0);
ALTER TABLE "order_status_history"
    ADD CONSTRAINT "order_status_history_actor_check"
    CHECK ("changed_by_system" = TRUE OR "changed_by_staff_user_id" IS NOT NULL),
    ADD CONSTRAINT "order_status_history_status_check"
    CHECK ("to_status" IN ('PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'));
ALTER TABLE "order_tracking_token"
    ADD CONSTRAINT "order_tracking_token_expiry_check" CHECK ("expires_at" > "created_at"),
    ADD CONSTRAINT "order_tracking_token_revocation_check"
    CHECK ("revoked_at" IS NULL OR "revoked_at" >= "created_at"),
    ADD CONSTRAINT "order_tracking_token_key_version_check" CHECK ("token_key_version" > 0);
ALTER TABLE "delivery"
    ADD CONSTRAINT "delivery_status_check"
    CHECK ("status" IN ('PENDING', 'ASSIGNED', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'CANCELLED'));

-- ============================================================================
-- PAIEMENT : ledger append-only (§3.12)
-- ============================================================================
ALTER TABLE "payment"
    ADD CONSTRAINT "payment_kind_check"
    CHECK ("kind" IN ('ATTEMPT', 'CONFIRMED', 'FAILED', 'VOID', 'REFUND')),
    ADD CONSTRAINT "payment_method_check"
    CHECK ("method" IN ('CASH', 'MOBILE_MONEY_MANUAL', 'OTHER_MANUAL')),
    ADD CONSTRAINT "payment_amount_check" CHECK ("amount_xof" > 0),
    ADD CONSTRAINT "payment_manual_actor_check"
    CHECK ("is_manual_confirmation" = FALSE OR "recorded_by_staff_user_id" IS NOT NULL),
    ADD CONSTRAINT "payment_confirmed_proof_check"
    CHECK ("kind" <> 'CONFIRMED' OR (
        "confirmed_at" IS NOT NULL AND (
            ("is_manual_confirmation" = TRUE AND "recorded_by_staff_user_id" IS NOT NULL AND "evidence" IS NOT NULL)
            OR ("is_manual_confirmation" = FALSE AND "provider_event_id" IS NOT NULL AND "provider_reference" IS NOT NULL)
        )
    )),
    ADD CONSTRAINT "payment_v1_manual_only_check"
    CHECK ("kind" <> 'CONFIRMED' OR "is_manual_confirmation" = TRUE),
    ADD CONSTRAINT "payment_origin_required_check"
    CHECK ("kind" NOT IN ('CONFIRMED', 'FAILED', 'VOID', 'REFUND') OR "origin_payment_id" IS NOT NULL),
    ADD CONSTRAINT "payment_attempt_no_origin_check"
    CHECK ("kind" <> 'ATTEMPT' OR "origin_payment_id" IS NULL),
    ADD CONSTRAINT "payment_refund_traceability_check"
    CHECK ("kind" <> 'REFUND' OR ("recorded_by_staff_user_id" IS NOT NULL AND "reason" IS NOT NULL)),
    ADD CONSTRAINT "payment_terminal_reason_check"
    CHECK ("kind" NOT IN ('FAILED', 'VOID') OR "reason" IS NOT NULL);

-- FK composite : interdit tout rattachement à une ligne d'une autre commande.
ALTER TABLE "payment"
    ADD CONSTRAINT "payment_origin_order_fkey"
    FOREIGN KEY ("origin_payment_id", "order_id")
    REFERENCES "payment"("id", "order_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Au plus un résultat terminal par ATTEMPT ; remboursements partiels multiples autorisés.
CREATE UNIQUE INDEX "payment_terminal_outcome_key"
    ON "payment"("origin_payment_id")
    WHERE "origin_payment_id" IS NOT NULL AND "kind" IN ('CONFIRMED', 'FAILED', 'VOID');
CREATE UNIQUE INDEX "payment_provider_reference_key"
    ON "payment"("provider", "provider_reference")
    WHERE "provider" IS NOT NULL AND "provider_reference" IS NOT NULL;

CREATE OR REPLACE FUNCTION payment_before_insert_origin() RETURNS trigger AS $$
DECLARE
    v_origin_kind TEXT;
    v_origin_amount BIGINT;
BEGIN
    IF NEW."origin_payment_id" IS NULL THEN
        IF NEW."kind" <> 'ATTEMPT' THEN
            RAISE EXCEPTION 'PAYMENT_ORIGIN_INVALID' USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;

    SELECT "kind", "amount_xof"
    INTO v_origin_kind, v_origin_amount
    FROM "payment"
    WHERE "id" = NEW."origin_payment_id" AND "order_id" = NEW."order_id"
    FOR UPDATE;

    IF NEW."kind" IN ('CONFIRMED', 'FAILED', 'VOID') THEN
        IF v_origin_kind IS DISTINCT FROM 'ATTEMPT' OR v_origin_amount <> NEW."amount_xof" THEN
            RAISE EXCEPTION 'PAYMENT_ORIGIN_INVALID' USING ERRCODE = '23514';
        END IF;
    ELSIF NEW."kind" = 'REFUND' THEN
        IF v_origin_kind IS DISTINCT FROM 'CONFIRMED' THEN
            RAISE EXCEPTION 'PAYMENT_ORIGIN_INVALID' USING ERRCODE = '23514';
        END IF;
    ELSE
        RAISE EXCEPTION 'PAYMENT_ORIGIN_INVALID' USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "payment_before_insert_origin"
    BEFORE INSERT ON "payment"
    FOR EACH ROW EXECUTE FUNCTION payment_before_insert_origin();

-- Ordre de verrous uniforme : Order FOR UPDATE -> Payment FOR UPDATE -> SUM(REFUND).
CREATE OR REPLACE FUNCTION payment_refund_cap() RETURNS trigger AS $$
DECLARE
    v_origin_amount BIGINT;
    v_refunded NUMERIC;
BEGIN
    PERFORM 1 FROM "order" WHERE "id" = NEW."order_id" FOR UPDATE;

    SELECT "amount_xof" INTO v_origin_amount
    FROM "payment"
    WHERE "id" = NEW."origin_payment_id" AND "order_id" = NEW."order_id"
    FOR UPDATE;

    SELECT COALESCE(SUM("amount_xof"), 0) INTO v_refunded
    FROM "payment"
    WHERE "kind" = 'REFUND' AND "origin_payment_id" = NEW."origin_payment_id";

    IF NEW."amount_xof"::NUMERIC > v_origin_amount::NUMERIC - v_refunded THEN
        RAISE EXCEPTION 'REFUND_EXCEEDS_REMAINING' USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "payment_refund_cap"
    BEFORE INSERT ON "payment"
    FOR EACH ROW
    WHEN (NEW."kind" = 'REFUND')
    EXECUTE FUNCTION payment_refund_cap();

CREATE OR REPLACE FUNCTION payment_immutable() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'PAYMENT_IMMUTABLE' USING ERRCODE = '23514';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "payment_immutable"
    BEFORE UPDATE OR DELETE ON "payment"
    FOR EACH ROW EXECUTE FUNCTION payment_immutable();

CREATE TRIGGER "order_status_history_immutable"
    BEFORE UPDATE OR DELETE ON "order_status_history"
    FOR EACH ROW EXECUTE FUNCTION payment_immutable();

-- ============================================================================
-- INVARIANT ORDER / DELIVERY (§3.13.1) — 7 cas, verrous Order -> Delivery
-- ============================================================================
CREATE OR REPLACE FUNCTION delivery_before_write() RETURNS trigger AS $$
DECLARE
    v_mode TEXT;
BEGIN
    IF TG_OP = 'UPDATE' AND NEW."order_id" <> OLD."order_id" THEN
        RAISE EXCEPTION 'DELIVERY_ORDER_ID_IMMUTABLE' USING ERRCODE = '23514';
    END IF;

    SELECT "fulfillment_mode" INTO v_mode
    FROM "order" WHERE "id" = NEW."order_id" FOR UPDATE;

    IF v_mode IS DISTINCT FROM 'DELIVERY' THEN
        RAISE EXCEPTION 'DELIVERY_ON_PICKUP_ORDER' USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "delivery_before_write"
    BEFORE INSERT OR UPDATE ON "delivery"
    FOR EACH ROW EXECUTE FUNCTION delivery_before_write();

CREATE OR REPLACE FUNCTION delivery_before_delete() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'DELIVERY_DELETE_FORBIDDEN' USING ERRCODE = '23514';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "delivery_before_delete"
    BEFORE DELETE ON "delivery"
    FOR EACH ROW EXECUTE FUNCTION delivery_before_delete();

CREATE OR REPLACE FUNCTION order_before_update_of_fulfillment_mode() RETURNS trigger AS $$
BEGIN
    IF OLD."fulfillment_mode" = 'DELIVERY' AND NEW."fulfillment_mode" = 'PICKUP' THEN
        PERFORM 1 FROM "delivery" WHERE "order_id" = OLD."id" FOR UPDATE;
        IF FOUND THEN
            RAISE EXCEPTION 'PICKUP_WITH_DELIVERY' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "order_before_update_of_fulfillment_mode"
    BEFORE UPDATE OF "fulfillment_mode" ON "order"
    FOR EACH ROW EXECUTE FUNCTION order_before_update_of_fulfillment_mode();

-- Contraintes différées : vérification du comptage exact au COMMIT.
CREATE OR REPLACE FUNCTION check_order_delivery_invariant() RETURNS trigger AS $$
DECLARE
    v_order_id UUID;
    v_mode TEXT;
    v_count BIGINT;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_order_id := OLD."order_id";
    ELSIF TG_TABLE_NAME = 'order' THEN
        v_order_id := NEW."id";
    ELSE
        v_order_id := NEW."order_id";
    END IF;

    SELECT "fulfillment_mode" INTO v_mode FROM "order" WHERE "id" = v_order_id;
    SELECT COUNT(*) INTO v_count FROM "delivery" WHERE "order_id" = v_order_id;

    IF v_mode = 'PICKUP' AND v_count <> 0 THEN
        RAISE EXCEPTION 'PICKUP_WITH_DELIVERY' USING ERRCODE = '23514';
    ELSIF v_mode = 'DELIVERY' AND v_count = 0 THEN
        RAISE EXCEPTION 'DELIVERY_WITHOUT_DELIVERY' USING ERRCODE = '23514';
    ELSIF v_mode = 'DELIVERY' AND v_count > 1 THEN
        RAISE EXCEPTION 'MULTIPLE_DELIVERIES_FOR_ORDER' USING ERRCODE = '23514';
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "order_delivery_invariant"
    AFTER INSERT OR UPDATE OF "fulfillment_mode" ON "order"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION check_order_delivery_invariant();

CREATE CONSTRAINT TRIGGER "delivery_order_invariant"
    AFTER INSERT OR UPDATE OF "order_id" OR DELETE ON "delivery"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION check_order_delivery_invariant();
