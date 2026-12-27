import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { parseEnv } from "../src/config/env.js";
import {
  buildTestApp,
  createCatalogFixture,
  createCustomer,
  createStaff,
  prisma,
  type CatalogFixture,
} from "./helpers/orders-fixtures.js";

let app: FastifyInstance;
let fixture: CatalogFixture;
let staff: Awaited<ReturnType<typeof createStaff>>;
let customer: Awaited<ReturnType<typeof createCustomer>>;
const createdOrderIds: string[] = [];
const createdStaffIds: string[] = [];
const createdCustomerIds: string[] = [];

function guestHeaders(cookie?: string): Record<string, string> {
  return {
    origin: "http://localhost:3000",
    ...(cookie ? { cookie } : {}),
  };
}

function key(label: string): string {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function guestItemBody(fixture: CatalogFixture, extra?: Record<string, unknown>) {
  return {
    fulfillmentMode: "PICKUP",
    customer: { name: "Client Test", phone: "+229 97 00 00 00" },
    items: [{ productId: fixture.productId, quantity: 2 }],
    ...extra,
  };
}

async function createGuestOrder(options?: { freshCookie?: boolean; body?: Record<string, unknown> }) {
  const init = await app.inject({
    method: "POST",
    url: "/guest-session/init",
    headers: guestHeaders(),
  });
  expect(init.statusCode).toBe(201);
  const setCookie = init.headers["set-cookie"];
  const cookieString = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  expect(cookieString).toContain("__Host-guest_sid=");
  expect(cookieString).toContain("HttpOnly");
  expect(cookieString).toContain("Secure");
  expect(cookieString).toContain("SameSite=Strict");
  const cookie = cookieString!.split(";")[0]!;

  const idem = key("order");
  const created = await app.inject({
    method: "POST",
    url: "/orders",
    headers: { ...guestHeaders(options?.freshCookie ? undefined : cookie), "idempotency-key": idem },
    payload: options?.body ?? guestItemBody(fixture),
  });
  expect(created.statusCode).toBe(201);
  createdOrderIds.push(created.json().id);
  return { status: created.statusCode, body: created.json(), idem, cookie };
}

beforeAll(async () => {
  app = await buildTestApp();
  fixture = await createCatalogFixture();
  staff = await createStaff();
  customer = await createCustomer();
  createdStaffIds.push(staff.staffUserId);
  createdCustomerIds.push(customer.customerAccountId);
});

afterAll(async () => {
  // Nettoyage de fixtures de test uniquement : les triggers d'immuabilité sont levés
  // localement dans cette transaction afin de supprimer les lignes créées par les tests.
  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL session_replication_role = 'replica'");
    const orderIds = createdOrderIds.filter((id): id is string => typeof id === "string");
    if (orderIds.length > 0) {
      await tx.payment.deleteMany({ where: { orderId: { in: orderIds } } });
      await tx.delivery.deleteMany({ where: { orderId: { in: orderIds } } });
      await tx.orderTrackingToken.deleteMany({ where: { orderId: { in: orderIds } } });
      await tx.orderStatusHistory.deleteMany({ where: { orderId: { in: orderIds } } });
      await tx.orderItemOption.deleteMany({
        where: { orderItem: { orderId: { in: orderIds } } },
      });
      await tx.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
      await tx.order.deleteMany({ where: { id: { in: orderIds } } });
    }
    await tx.auditLog.deleteMany({});
    await tx.guestOrderSession.deleteMany({});
    await tx.idempotencyRecord.deleteMany({});
    await tx.customerAccount.deleteMany({ where: { id: { in: createdCustomerIds } } });
    await tx.staffUser.deleteMany({ where: { id: { in: createdStaffIds } } });
  });
  await fixture.cleanup();
  await app.close();
  await prisma.$disconnect();
});

describe("LOT 4 — session invité, prix BigInt, idempotence, suivi option B", () => {
  it("calcule le prix sur le serveur en BigInt et n'accepte aucun montant client", async () => {
    const result = await createGuestOrder({
      body: {
        ...guestItemBody(fixture),
        items: [
          { productId: fixture.productId, quantity: 2, optionIds: [fixture.optionPaidId] },
        ],
        subtotalXof: "1",
        totalXof: "1",
      },
    });
    expect(result.status).toBe(201);
    expect(result.body.subtotalXof).toBe("3600");
    expect(result.body.totalXof).toBe("3600");
    expect(result.body.deliveryFeeXof).toBe("0");
    expect(result.body.delivery).toBeNull();
    expect(result.body.paymentStatus).toBe("UNPAID");
    expect(result.body.trackingUrl).toContain("/suivi/");
    expect(result.body.trackingUrl).toContain("#t=");

    const stored = await prisma.order.findUniqueOrThrow({ where: { id: result.body.id } });
    expect(stored.totalXof).toBe(3600n);
    expect(stored.guestSessionId).not.toBeNull();

    const snapshot = await prisma.orderTrackingToken.findMany({ where: { orderId: stored.id } });
    expect(snapshot).toHaveLength(1);
    expect(snapshot[0]!.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(snapshot[0])).not.toContain("#t=");
    expect(Object.keys(snapshot[0]!)).not.toContain("token_encrypted");
  });

  it("rejette un produit indisponible, une option incompatible et un client sans origine autorisée", async () => {
    const init = await app.inject({ method: "POST", url: "/guest-session/init", headers: guestHeaders() });
    const cookie = (Array.isArray(init.headers["set-cookie"]) ? init.headers["set-cookie"][0] : init.headers["set-cookie"])!
      .split(";")[0]!;

    const unavailable = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...guestHeaders(cookie), "idempotency-key": key("unavail") },
      payload: guestItemBody(fixture, {
        items: [{ productId: fixture.secondProductId, quantity: 1 }],
      }),
    });
    expect(unavailable.statusCode).toBe(422);
    expect(unavailable.json().error.code).toBe("PRODUCT_UNAVAILABLE");

    const invalidOption = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...guestHeaders(cookie), "idempotency-key": key("opt") },
      payload: guestItemBody(fixture, {
        items: [{ productId: fixture.productId, quantity: 1, optionIds: [fixture.optionPaidId, fixture.optionPaidId] }],
      }),
    });
    expect(invalidOption.statusCode).toBe(422);
    expect(invalidOption.json().error.code).toBe("OPTION_INVALID");

    const badOrigin = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { origin: "http://evil.example", "idempotency-key": key("csrf") },
      payload: guestItemBody(fixture),
    });
    expect(badOrigin.statusCode).toBe(403);

    const noKey = await app.inject({
      method: "POST",
      url: "/orders",
      headers: guestHeaders(cookie),
      payload: guestItemBody(fixture),
    });
    expect(noKey.statusCode).toBe(400);
    expect(noKey.json().error.code).toBe("IDEMPOTENCY_KEY_REQUIRED");
  });

  it("rejette PICKUP avec livraison et DELIVERY sans zone active", async () => {
    const init = await app.inject({ method: "POST", url: "/guest-session/init", headers: guestHeaders() });
    const cookie = (Array.isArray(init.headers["set-cookie"]) ? init.headers["set-cookie"][0] : init.headers["set-cookie"])!
      .split(";")[0]!;

    const pickupWithDelivery = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...guestHeaders(cookie), "idempotency-key": key("pickup-delivery") },
      payload: guestItemBody(fixture, {
        delivery: { addressLine: "Rue Test 1", zone: fixture.zoneCode },
      }),
    });
    expect(pickupWithDelivery.statusCode).toBe(422);
    expect(pickupWithDelivery.json().error.code).toBe("DELIVERY_INCONSISTENT_WITH_PICKUP");

    const deliveryWithoutZone = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...guestHeaders(cookie), "idempotency-key": key("no-zone") },
      payload: guestItemBody(fixture, {
        fulfillmentMode: "DELIVERY",
        delivery: { addressLine: "Rue Test 1", zone: "ZONE-INEXISTANTE" },
      }),
    });
    expect(deliveryWithoutZone.statusCode).toBe(422);
    expect(deliveryWithoutZone.json().error.code).toBe("DELIVERY_ZONE_UNAVAILABLE");
  });

  it("crée exactement 1 Delivery pour DELIVERY, 0 pour PICKUP et interdit delete/update croisé", async () => {
    const deliveryOrder = await createGuestOrder({
      body: {
        ...guestItemBody(fixture),
        fulfillmentMode: "DELIVERY",
        delivery: { addressLine: "Rue Test 12", zone: fixture.zoneCode },
      },
    });
    expect(deliveryOrder.status).toBe(201);
    expect(deliveryOrder.body.deliveryFeeXof).toBe("500");
    expect(deliveryOrder.body.totalXof).toBe("3500");
    expect(deliveryOrder.body.delivery.status).toBe("PENDING");

    const delivery = await prisma.delivery.findUniqueOrThrow({
      where: { orderId: deliveryOrder.body.id },
    });

    await expect(
      prisma.delivery.create({
        data: { orderId: deliveryOrder.body.id, status: "PENDING", addressLine: "Doublon" },
      }),
    ).rejects.toThrow();

    // PICKUP -> DELIVERY sans Delivery : violation différée au COMMIT
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: deliveryOrder.body.id },
          data: { fulfillmentMode: "PICKUP", deliveryFeeXof: 0n, totalXof: 3000n },
        });
      }),
    ).rejects.toThrow();

    // UPDATE order_id interdit
    const pickupOrder = await createGuestOrder();
    await expect(
      prisma.delivery.update({
        where: { id: delivery.id },
        data: { orderId: pickupOrder.body.id },
      }),
    ).rejects.toThrow();

    // DELETE Delivery interdit
    await expect(prisma.delivery.delete({ where: { id: delivery.id } })).rejects.toThrow();
  });

  it("idempotence durable : rejeu sans trackingUrl, conflit de payload, rollback total et isolation d'acteur", async () => {
    const first = await createGuestOrder();
    expect(first.status).toBe(201);

    const replay = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...guestHeaders(first.cookie), "idempotency-key": first.idem },
      payload: guestItemBody(fixture),
    });
    expect(replay.statusCode).toBe(201);
    const withoutTrackingUrl = { ...first.body };
    delete withoutTrackingUrl.trackingUrl;
    expect(replay.json()).toEqual(withoutTrackingUrl);
    expect(replay.json().trackingUrl).toBeUndefined();

    const payloadConflict = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...guestHeaders(first.cookie), "idempotency-key": first.idem },
      payload: guestItemBody(fixture, { notes: "Différent" }),
    });
    expect(payloadConflict.statusCode).toBe(409);
    expect(payloadConflict.json().error.code).toBe("IDEMPOTENCY_KEY_REUSED");

    const failedKey = key("failed");
    const failed = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...guestHeaders(first.cookie), "idempotency-key": failedKey },
      payload: guestItemBody(fixture, {
        items: [{ productId: fixture.secondProductId, quantity: 1 }],
      }),
    });
    expect(failed.statusCode).toBe(422);

    const retrySameKey = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...guestHeaders(first.cookie), "idempotency-key": failedKey },
      payload: guestItemBody(fixture),
    });
    expect(retrySameKey.statusCode).toBe(201);
    createdOrderIds.push(retrySameKey.json().id);

    // Autre session invité : même clé = intention distincte
    const other = await createGuestOrder({ body: guestItemBody(fixture), freshCookie: true });
    expect(other.status).toBe(201);
    expect(other.body.id).not.toBe(first.body.id);

    // Même clé, deux acteurs distincts (invité vs client) -> aucune collision
    const customerOrder = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...customer.headers, "idempotency-key": first.idem },
      payload: guestItemBody(fixture),
    });
    expect(customerOrder.statusCode).toBe(201);
    expect(customerOrder.json().trackingAvailable).toBe(false);
    createdOrderIds.push(customerOrder.json().id);

    const records = await prisma.idempotencyRecord.findMany({
      where: { key: first.idem },
    });
    expect(records).toHaveLength(2);
    expect(records.every((record) => record.status === "SUCCEEDED")).toBe(true);
    expect(records.every((record) => record.completedAt !== null)).toBe(true);
    // Aucun trackingUrl ne doit jamais être persisté dans response_json (option B).
    expect(records.every((record) => !JSON.stringify(record.responseJson).includes("trackingUrl"))).toBe(true);
  });

  it("suivi option B : GET /orders/:reference, 404 neutre, no-store, resend sans révoquer", async () => {
    const created = await createGuestOrder();
    const fragment = created.body.trackingUrl.split("#t=")[1]!;
    const reference = created.body.referenceCode;

    const tracked = await app.inject({
      method: "GET",
      url: `/orders/${reference}`,
      headers: { "x-tracking-token": fragment },
    });
    expect(tracked.statusCode).toBe(200);
    expect(tracked.headers["cache-control"]).toBe("no-store");
    expect(tracked.headers["referrer-policy"]).toBe("no-referrer");
    expect(tracked.json().id).toBe(created.body.id);
    expect(tracked.json().trackingUrl).toBeUndefined();

    const badToken = await app.inject({
      method: "GET",
      url: `/orders/${reference}`,
      headers: { "x-tracking-token": "invalid-token" },
    });
    expect(badToken.statusCode).toBe(404);
    expect(badToken.json().error.code).toBe("TRACKING_INVALID");

    const wrongOrder = await app.inject({
      method: "GET",
      url: "/orders/RR-INCONNU",
      headers: { "x-tracking-token": fragment },
    });
    expect(wrongOrder.statusCode).toBe(404);

    const resend = await app.inject({
      method: "POST",
      url: `/orders/${reference}/tracking-link/resend`,
      headers: guestHeaders(created.cookie),
    });
    expect(resend.statusCode).toBe(200);
    expect(resend.json().trackingUrl).toContain("#t=");
    expect(resend.json().trackingUrl.split("#t=")[1]).not.toBe(fragment);

    expect(
      (
        await app.inject({
          method: "GET",
          url: `/orders/${reference}`,
          headers: { "x-tracking-token": fragment },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: "GET",
          url: `/orders/${reference}`,
          headers: { "x-tracking-token": resend.json().trackingUrl.split("#t=")[1] },
        })
      ).statusCode,
    ).toBe(200);

    const tokens = await prisma.orderTrackingToken.findMany({ where: { orderId: created.body.id } });
    expect(tokens).toHaveLength(2);
    expect(tokens.every((token) => token.revokedAt === null)).toBe(true);
  });

  it("rotation versionnée : ancien token reste vérifiable sans ré-hachage", async () => {
    const created = await createGuestOrder();
    const fragment = created.body.trackingUrl.split("#t=")[1]!;
    const tokenRow = await prisma.orderTrackingToken.findFirstOrThrow({
      where: { orderId: created.body.id },
    });

    const oldSecret = process.env.TRACKING_TOKEN_SECRET_V1!;
    process.env.TRACKING_TOKEN_SECRET_V2 = "v2-secret-for-rotation-testing-0123456789";
    const rotatedEnv = parseEnv({
      ...process.env,
      TRACKING_TOKEN_SECRET_V2: process.env.TRACKING_TOKEN_SECRET_V2,
    });

    const rotatedApp = await buildApp({
      env: rotatedEnv,
      prismaClient: prisma,
      rateLimit: { max: 10_000, timeWindow: 60_000 },
    });
    await rotatedApp.ready();

    try {
      const response = await rotatedApp.inject({
        method: "GET",
        url: `/orders/${created.body.referenceCode}`,
        headers: { "x-tracking-token": fragment },
      });
      expect(response.statusCode).toBe(200);

      const newToken = await rotatedApp.inject({
        method: "POST",
        url: `/orders/${created.body.referenceCode}/tracking-link/resend`,
        headers: guestHeaders(created.cookie),
      });
      expect(newToken.statusCode).toBe(200);
      const newRow = await prisma.orderTrackingToken.findFirstOrThrow({
        where: { orderId: created.body.id, tokenKeyVersion: 2 },
      });
      expect(newRow.id).not.toBe(tokenRow.id);
      expect(
        (
          await rotatedApp.inject({
            method: "GET",
            url: `/orders/${created.body.referenceCode}`,
            headers: { "x-tracking-token": newToken.json().trackingUrl.split("#t=")[1] },
          })
        ).statusCode,
      ).toBe(200);
    } finally {
      delete process.env.TRACKING_TOKEN_SECRET_V2;
      process.env.TRACKING_TOKEN_SECRET_V1 = oldSecret;
      await rotatedApp.close();
    }
  });

  it("ownership client : /me/orders, /me/orders/:id, transitions et permissions staff", async () => {
    const own = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...customer.headers, "idempotency-key": key("cust") },
      payload: guestItemBody(fixture),
    });
    expect(own.statusCode).toBe(201);
    createdOrderIds.push(own.json().id);

    const list = await app.inject({ method: "GET", url: "/me/orders", headers: customer.headers });
    expect(list.statusCode).toBe(200);
    expect(list.json().some((order: { id: string }) => order.id === own.json().id)).toBe(true);

    const detail = await app.inject({
      method: "GET",
      url: `/me/orders/${own.json().id}`,
      headers: customer.headers,
    });
    expect(detail.statusCode).toBe(200);

    const otherCustomer = await createCustomer();
    createdCustomerIds.push(otherCustomer.customerAccountId);
    const forbidden = await app.inject({
      method: "GET",
      url: `/me/orders/${own.json().id}`,
      headers: otherCustomer.headers,
    });
    expect(forbidden.statusCode).toBe(404);
    expect(
      (
        await app.inject({
          method: "GET",
          url: `/orders/${own.json().referenceCode}`,
          headers: otherCustomer.headers,
        })
      ).statusCode,
    ).toBe(404);

    const confirm = await app.inject({
      method: "POST",
      url: `/admin/orders/${own.json().id}/status`,
      headers: staff.headers,
      payload: { toStatus: "CONFIRMED" },
    });
    expect(confirm.statusCode).toBe(200);
    expect(confirm.json().orderStatus).toBe("CONFIRMED");

    const illegal = await app.inject({
      method: "POST",
      url: `/admin/orders/${own.json().id}/status`,
      headers: staff.headers,
      payload: { toStatus: "COMPLETED" },
    });
    expect(illegal.statusCode).toBe(409);
    expect(illegal.json().error.code).toBe("INVALID_TRANSITION");

    const limited = await createStaff([]);
    createdStaffIds.push(limited.staffUserId);
    const denied = await app.inject({
      method: "GET",
      url: "/admin/orders",
      headers: limited.headers,
    });
    expect(denied.statusCode).toBe(403);

    const history = await prisma.orderStatusHistory.findMany({ where: { orderId: own.json().id } });
    expect(history).toHaveLength(2);
    expect(history[1]!.toStatus).toBe("CONFIRMED");
    expect(history[1]!.changedByStaffUserId).toBe(staff.staffUserId);
  });
});

describe("LOT 6 — ledger Payment append-only, remboursements plafonnés, livraison", () => {
  it("enregistre ATTEMPT -> CONFIRMED, dérive PaymentStatus, rejette surpaiement et double résultat", async () => {
    const customerOrder = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...customer.headers, "idempotency-key": key("pay-cust") },
      payload: guestItemBody(fixture),
    });
    expect(customerOrder.statusCode).toBe(201);
    createdOrderIds.push(customerOrder.json().id);
    const orderId = customerOrder.json().id;

    const attempt = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/payments`,
      headers: { ...staff.headers, "idempotency-key": key("attempt") },
      payload: { kind: "ATTEMPT", amountXof: "2000", method: "CASH" },
    });
    expect(attempt.statusCode).toBe(201);
    expect(attempt.json().kind).toBe("ATTEMPT");

    const pending = await app.inject({
      method: "GET",
      url: `/admin/orders/${orderId}/payments`,
      headers: staff.headers,
    });
    expect(pending.json().paymentStatus).toBe("PENDING");
    expect(pending.json().netCollectedXof).toBe("0");

    const confirmedKey = key("confirmed");
    const confirmPayload = {
      kind: "CONFIRMED",
      originPaymentId: attempt.json().id,
      amountXof: "2000",
      method: "CASH",
      isManualConfirmation: true,
      evidence: "Recu-caisse-test",
    };
    const confirmed = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/payments`,
      headers: { ...staff.headers, "idempotency-key": confirmedKey },
      payload: confirmPayload,
    });
    expect(confirmed.statusCode).toBe(201);
    expect(confirmed.json().isManualConfirmation).toBe(true);

    const replay = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/payments`,
      headers: { ...staff.headers, "idempotency-key": confirmedKey },
      payload: {
        kind: "CONFIRMED",
        originPaymentId: attempt.json().id,
        amountXof: "2000",
        method: "CASH",
        isManualConfirmation: true,
        evidence: "Recu-caisse-test",
      },
    });
    expect(replay.statusCode).toBe(201);
    expect(replay.json().id).toBe(confirmed.json().id);

    const secondOutcome = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/payments`,
      headers: { ...staff.headers, "idempotency-key": key("second-outcome") },
      payload: {
        kind: "FAILED",
        originPaymentId: attempt.json().id,
        amountXof: "2000",
        method: "CASH",
        reason: "Doublon",
      },
    });
    expect(secondOutcome.statusCode).toBe(409);
    expect(secondOutcome.json().error.code).toBe("PAYMENT_TERMINAL_ALREADY_RECORDED");

    const overpayAttempt = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/payments`,
      headers: { ...staff.headers, "idempotency-key": key("over-attempt") },
      payload: { kind: "ATTEMPT", amountXof: "1500", method: "CASH" },
    });
    const overpay = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/payments`,
      headers: { ...staff.headers, "idempotency-key": key("over-confirm") },
      payload: {
        kind: "CONFIRMED",
        originPaymentId: overpayAttempt.json().id,
        amountXof: "1500",
        method: "CASH",
        isManualConfirmation: true,
        evidence: "Recu-test",
      },
    });
    expect(overpay.statusCode).toBe(422);
    expect(overpay.json().error.code).toBe("OVERPAYMENT_REJECTED");

    const ledger = await app.inject({
      method: "GET",
      url: `/admin/orders/${orderId}/payments`,
      headers: staff.headers,
    });
    expect(ledger.json().paymentStatus).toBe("PARTIALLY_PAID");
    expect(ledger.json().netCollectedXof).toBe("2000");

    const audits = await prisma.auditLog.findMany({
      where: { entityType: "Payment", entityId: { in: [attempt.json().id, confirmed.json().id] } },
    });
    expect(audits).toHaveLength(2);
    expect(
      audits.every(
        (audit) =>
          audit.afterSnapshot &&
          typeof audit.afterSnapshot === "object" &&
          !JSON.stringify(audit.afterSnapshot).includes("Recu-caisse-test"),
      ),
    ).toBe(true);
  });

  it("non-commande / origine invalide / immuabilité du ledger", async () => {
    const firstOrder = await createGuestOrder();
    const secondOrder = await createGuestOrder();
    const crossAttempt = await app.inject({
      method: "POST",
      url: `/admin/orders/${secondOrder.body.id}/payments`,
      headers: { ...staff.headers, "idempotency-key": key("cross") },
      payload: { kind: "ATTEMPT", amountXof: "1000", method: "CASH" },
    });
    expect(crossAttempt.statusCode).toBe(201);

    const crossOrigin = await app.inject({
      method: "POST",
      url: `/admin/orders/${firstOrder.body.id}/payments`,
      headers: { ...staff.headers, "idempotency-key": key("cross-origin") },
      payload: {
        kind: "CONFIRMED",
        originPaymentId: crossAttempt.json().id,
        amountXof: "1000",
        method: "CASH",
        isManualConfirmation: true,
        evidence: "Recu-test",
      },
    });
    expect(crossOrigin.statusCode).toBe(422);
    expect(crossOrigin.json().error.code).toBe("PAYMENT_ORIGIN_INVALID");

    await expect(
      prisma.payment.update({
        where: { id: crossAttempt.json().id },
        data: { amountXof: 2000n },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.payment.delete({ where: { id: crossAttempt.json().id } }),
    ).rejects.toThrow();
  });

  it("remboursements partiels plafonnés 1500 -> 500 -> 400 -> 600 ; 601 rejeté", async () => {
    const orderCreated = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...customer.headers, "idempotency-key": key("refund-cust") },
      payload: guestItemBody(fixture),
    });
    createdOrderIds.push(orderCreated.json().id);
    const orderId = orderCreated.json().id;

    const attempt = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/payments`,
      headers: { ...staff.headers, "idempotency-key": key("r-attempt") },
      payload: { kind: "ATTEMPT", amountXof: "1500", method: "MOBILE_MONEY_MANUAL" },
    });
    const confirmed = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/payments`,
      headers: { ...staff.headers, "idempotency-key": key("r-confirm") },
      payload: {
        kind: "CONFIRMED",
        originPaymentId: attempt.json().id,
        amountXof: "1500",
        method: "MOBILE_MONEY_MANUAL",
        isManualConfirmation: true,
        evidence: "Preuve-test",
      },
    });
    const originId = confirmed.json().id;

    for (const amount of ["500", "400", "600"]) {
      const refund = await app.inject({
        method: "POST",
        url: `/admin/payments/${originId}/refund`,
        headers: { ...staff.headers, "idempotency-key": key(`refund-${amount}`) },
        payload: { amountXof: amount, reason: "Remboursement test" },
      });
      expect(refund.statusCode).toBe(201);
      expect(refund.json().kind).toBe("REFUND");
      expect(refund.json().amountXof).toBe(amount);
      expect(refund.json().method).toBe("MOBILE_MONEY_MANUAL");
    }

    const exceeded = await app.inject({
      method: "POST",
      url: `/admin/payments/${originId}/refund`,
      headers: { ...staff.headers, "idempotency-key": key("refund-exceeded") },
      payload: { amountXof: "1", reason: "Dépassement" },
    });
    expect(exceeded.statusCode).toBe(422);
    expect(exceeded.json().error.code).toBe("REFUND_EXCEEDS_REMAINING");

    const excessRows = await prisma.auditLog.findMany({
      where: { action: "PAYMENT_RECORD", afterSnapshot: { path: ["reason"], equals: "Dépassement" } },
    });
    expect(excessRows).toHaveLength(0);

    const ledger = await app.inject({
      method: "GET",
      url: `/admin/orders/${orderId}/payments`,
      headers: staff.headers,
    });
    expect(ledger.json().refundedXof).toBe("1500");
    expect(ledger.json().netCollectedXof).toBe("0");
    expect(ledger.json().paymentStatus).toBe("REFUNDED");

    const directOverflow = prisma.payment.create({
      data: {
        orderId,
        kind: "REFUND",
        amountXof: 1n,
        originPaymentId: originId,
        method: "MOBILE_MONEY_MANUAL",
        recordedByStaffUserId: staff.staffUserId,
        reason: "Dépassement direct",
      },
    });
    await expect(directOverflow).rejects.toThrow(/REFUND_EXCEEDS_REMAINING/);
  });

  it("deux remboursements concurrents : exactement un seul réussi", async () => {
    const orderCreated = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { ...customer.headers, "idempotency-key": key("conc-cust") },
      payload: guestItemBody(fixture),
    });
    createdOrderIds.push(orderCreated.json().id);
    const orderId = orderCreated.json().id;

    const attempt = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/payments`,
      headers: { ...staff.headers, "idempotency-key": key("conc-attempt") },
      payload: { kind: "ATTEMPT", amountXof: "1000", method: "CASH" },
    });
    const confirmed = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/payments`,
      headers: { ...staff.headers, "idempotency-key": key("conc-confirm") },
      payload: {
        kind: "CONFIRMED",
        originPaymentId: attempt.json().id,
        amountXof: "1000",
        method: "CASH",
        isManualConfirmation: true,
        evidence: "Preuve-test",
      },
    });
    const originId = confirmed.json().id;

    const outcomes = await Promise.all([
      app.inject({
        method: "POST",
        url: `/admin/payments/${originId}/refund`,
        headers: { ...staff.headers, "idempotency-key": key("conc-refund-a") },
        payload: { amountXof: "700", reason: "Concurrence A" },
      }),
      app.inject({
        method: "POST",
        url: `/admin/payments/${originId}/refund`,
        headers: { ...staff.headers, "idempotency-key": key("conc-refund-b") },
        payload: { amountXof: "700", reason: "Concurrence B" },
      }),
    ]);
    expect(outcomes.filter((res) => res.statusCode === 201)).toHaveLength(1);
    expect(outcomes.filter((res) => res.statusCode === 422)).toHaveLength(1);

    const rows = await prisma.payment.findMany({
      where: { orderId, kind: "REFUND" },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.amountXof).toBe(700n);
  });

  it("séparation annulation / VOID / REFUND et PATCH livraison avec ordre de verrous", async () => {
    const guestOrder = await createGuestOrder({
      body: {
        ...guestItemBody(fixture),
        fulfillmentMode: "DELIVERY",
        delivery: { addressLine: "Rue Test 99", zone: fixture.zoneCode },
      },
    });
    const orderId = guestOrder.body.id;

    const attempt = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/payments`,
      headers: { ...staff.headers, "idempotency-key": key("void-attempt") },
      payload: { kind: "ATTEMPT", amountXof: "2000", method: "CASH" },
    });
    const voided = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/payments`,
      headers: { ...staff.headers, "idempotency-key": key("void-result") },
      payload: {
        kind: "VOID",
        originPaymentId: attempt.json().id,
        amountXof: "2000",
        method: "CASH",
        reason: "Annulation avant encaissement",
      },
    });
    expect(voided.statusCode).toBe(201);

    const cancel = await app.inject({
      method: "POST",
      url: `/admin/orders/${orderId}/cancel`,
      headers: staff.headers,
      payload: { reason: "Annulation test" },
    });
    expect(cancel.statusCode).toBe(200);
    expect(cancel.json().orderStatus).toBe("CANCELLED");
    expect(cancel.json().paymentStatus).toBe("VOID");

    const deliveries = await app.inject({
      method: "GET",
      url: "/admin/deliveries",
      headers: staff.headers,
    });
    expect(deliveries.statusCode).toBe(200);
    const delivery = deliveries.json().find((row: { orderId: string }) => row.orderId === orderId);
    expect(delivery).toBeDefined();

    const assigned = await app.inject({
      method: "PATCH",
      url: `/admin/deliveries/${delivery.id}`,
      headers: staff.headers,
      payload: { status: "ASSIGNED", assignedToStaffUserId: staff.staffUserId },
    });
    expect(assigned.statusCode).toBe(200);
    expect(assigned.json().status).toBe("ASSIGNED");

    const illegal = await app.inject({
      method: "PATCH",
      url: `/admin/deliveries/${delivery.id}`,
      headers: staff.headers,
      payload: { status: "DELIVERED" },
    });
    expect(illegal.statusCode).toBe(409);
    expect(illegal.json().error.code).toBe("INVALID_TRANSITION");
  });

  it("audit et contraintes SQL sont appliqués en base (aucune colonne dénormalisée)", async () => {
    const columns = await prisma.$queryRaw<Array<{ column_name: string }>>(Prisma.sql`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'order'
    `);
    const names = columns.map((row) => row.column_name);
    expect(names).not.toContain("payment_status");
    expect(names).not.toContain("status ENUM");

    // La migration ne sème aucune ligne commerciale : seules les fixtures de test existent.
    const { readFileSync } = await import("node:fs");
    const migration = readFileSync(
      new URL("../prisma/migrations/20261227194137_orders_payments/migration.sql", import.meta.url),
      "utf8",
    );
    expect(migration).not.toMatch(/INSERT\s+INTO\s+"(category|product|delivery_zone)"/i);
    expect(
      await Promise.all([
        prisma.category.count(),
        prisma.product.count(),
        prisma.deliveryZone.count(),
      ]),
    ).toEqual([1, 2, 1]);
  });
});
