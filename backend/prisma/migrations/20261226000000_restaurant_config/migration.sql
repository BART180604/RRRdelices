CREATE TABLE "restaurant_config" (
    "id" SMALLINT NOT NULL,
    "timezone" TEXT NOT NULL,
    "currency_code" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "restaurant_config_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "restaurant_config_id_check" CHECK ("id" = 1),
    CONSTRAINT "restaurant_config_currency_code_check" CHECK ("currency_code" = 'XOF')
);

INSERT INTO "restaurant_config" ("id", "timezone", "currency_code")
VALUES (1, 'Africa/Porto-Novo', 'XOF');

