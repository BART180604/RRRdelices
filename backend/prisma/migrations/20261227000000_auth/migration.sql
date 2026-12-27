CREATE TABLE "staff_user" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "staff_user_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "staff_user_email_key" UNIQUE ("email")
);

CREATE TABLE "role" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "role_code_key" UNIQUE ("code")
);

CREATE TABLE "permission" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "permission_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "permission_code_key" UNIQUE ("code")
);

CREATE TABLE "role_permission" (
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,

    CONSTRAINT "role_permission_pkey" PRIMARY KEY ("role_id", "permission_id")
);

CREATE TABLE "staff_user_role" (
    "staff_user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_user_role_pkey" PRIMARY KEY ("staff_user_id", "role_id")
);

CREATE TABLE "customer_account" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "phone" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "email_verified_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customer_account_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "customer_account_email_key" UNIQUE ("email"),
    CONSTRAINT "customer_account_phone_key" UNIQUE ("phone")
);

CREATE TABLE "otp_challenge" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "customer_account_id" UUID,
    "email" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_challenge_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "refresh_session" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "token_hash" TEXT NOT NULL,
    "family_id" UUID NOT NULL,
    "staff_user_id" UUID,
    "customer_account_id" UUID,
    "replaced_by_id" UUID,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_session_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "refresh_session_token_hash_key" UNIQUE ("token_hash"),
    CONSTRAINT "refresh_session_replaced_by_id_key" UNIQUE ("replaced_by_id"),
    CONSTRAINT "refresh_session_subject_check"
        CHECK (
            ((staff_user_id IS NOT NULL)::int + (customer_account_id IS NOT NULL)::int) = 1
        ),
    CONSTRAINT "refresh_session_replacement_check"
        CHECK (replaced_by_id IS NULL OR replaced_by_id <> id)
);

CREATE TABLE "audit_log" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "actor_staff_user_id" UUID,
    "actor_customer_id" UUID,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "before_snapshot" JSONB,
    "after_snapshot" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "staff_user_role_role_id_staff_user_id_idx"
    ON "staff_user_role"("role_id", "staff_user_id");
CREATE INDEX "otp_challenge_email_purpose_created_at_idx"
    ON "otp_challenge"("email", "purpose", "created_at");
CREATE INDEX "otp_challenge_expires_at_idx"
    ON "otp_challenge"("expires_at");
CREATE INDEX "refresh_session_family_id_idx"
    ON "refresh_session"("family_id");
CREATE INDEX "refresh_session_staff_user_id_idx"
    ON "refresh_session"("staff_user_id");
CREATE INDEX "refresh_session_customer_account_id_idx"
    ON "refresh_session"("customer_account_id");
CREATE INDEX "refresh_session_expires_at_idx"
    ON "refresh_session"("expires_at");
CREATE INDEX "audit_log_action_created_at_idx"
    ON "audit_log"("action", "created_at");
CREATE INDEX "audit_log_entity_type_entity_id_idx"
    ON "audit_log"("entity_type", "entity_id");

ALTER TABLE "role_permission"
    ADD CONSTRAINT "role_permission_role_id_fkey"
    FOREIGN KEY ("role_id") REFERENCES "role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "role_permission"
    ADD CONSTRAINT "role_permission_permission_id_fkey"
    FOREIGN KEY ("permission_id") REFERENCES "permission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "staff_user_role"
    ADD CONSTRAINT "staff_user_role_staff_user_id_fkey"
    FOREIGN KEY ("staff_user_id") REFERENCES "staff_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "staff_user_role"
    ADD CONSTRAINT "staff_user_role_role_id_fkey"
    FOREIGN KEY ("role_id") REFERENCES "role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "otp_challenge"
    ADD CONSTRAINT "otp_challenge_customer_account_id_fkey"
    FOREIGN KEY ("customer_account_id") REFERENCES "customer_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "refresh_session"
    ADD CONSTRAINT "refresh_session_staff_user_id_fkey"
    FOREIGN KEY ("staff_user_id") REFERENCES "staff_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "refresh_session"
    ADD CONSTRAINT "refresh_session_customer_account_id_fkey"
    FOREIGN KEY ("customer_account_id") REFERENCES "customer_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "refresh_session"
    ADD CONSTRAINT "refresh_session_replaced_by_id_fkey"
    FOREIGN KEY ("replaced_by_id") REFERENCES "refresh_session"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "audit_log"
    ADD CONSTRAINT "audit_log_actor_staff_user_id_fkey"
    FOREIGN KEY ("actor_staff_user_id") REFERENCES "staff_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "audit_log"
    ADD CONSTRAINT "audit_log_actor_customer_id_fkey"
    FOREIGN KEY ("actor_customer_id") REFERENCES "customer_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

WITH permission_codes(code, description) AS (
    VALUES
        ('staff:read', 'Read staff users'),
        ('staff:write', 'Create or update staff users'),
        ('staff:roles:write', 'Manage staff roles'),
        ('catalog:write', 'Manage catalogue'),
        ('catalog:availability:write', 'Manage catalogue availability'),
        ('orders:read', 'Read orders'),
        ('orders:create_manual', 'Create a manual order'),
        ('orders:status:update', 'Update order status'),
        ('orders:cancel', 'Cancel an order'),
        ('payments:read', 'Read payments'),
        ('payments:create', 'Record a payment'),
        ('payments:refund', 'Refund a payment'),
        ('deliveries:read', 'Read deliveries'),
        ('deliveries:update', 'Update deliveries'),
        ('loyalty:read', 'Read loyalty'),
        ('loyalty:write', 'Manage loyalty'),
        ('loyalty:adjust', 'Adjust loyalty'),
        ('waste:read', 'Read waste records'),
        ('waste:write', 'Record waste'),
        ('audit:read', 'Read audit logs')
)
INSERT INTO "permission" ("id", "code", "description")
SELECT gen_random_uuid(), code, description
FROM permission_codes
ON CONFLICT ("code") DO NOTHING;

WITH role_codes(code, name) AS (
    VALUES
        ('OWNER', 'Owner'),
        ('MANAGER', 'Manager'),
        ('CASHIER', 'Cashier'),
        ('COOK', 'Cook'),
        ('DELIVERY', 'Delivery')
)
INSERT INTO "role" ("id", "code", "name")
SELECT gen_random_uuid(), code, name
FROM role_codes
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permission" ("role_id", "permission_id")
SELECT r.id, p.id
FROM "role" r
CROSS JOIN "permission" p
WHERE r.code = 'OWNER'
ON CONFLICT DO NOTHING;
