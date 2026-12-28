import type { PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import {
  requireAuthentication,
  requirePermission,
  type AuthenticatedRequest,
} from "../../common/authorization.js";
import { assertAllowedOrigin, getIdempotencyKey } from "../../common/csrf.js";
import { AppError } from "../../common/errors.js";
import type { Env } from "../../config/env.js";
import { corsOrigins } from "../../config/env.js";
import { GuestSessionService } from "../guest/guest.service.js";
import { setGuestSessionCookie } from "../guest/guest.routes.js";
import { OrderService, serializeOrder, serializeStaffOrder } from "./orders.service.js";
import {
  createManualOrderSchema,
  createOrderSchema,
  orderCancelSchema,
  orderListQuerySchema,
  orderStatusUpdateSchema,
  referenceParamsSchema,
  uuidParamsSchema,
} from "./orders.schemas.js";

interface OrderRoutesOptions {
  env: Env;
  prisma: PrismaClient;
}

function noStore(reply: FastifyReply): void {
  reply.header("Cache-Control", "no-store");
  reply.header("Referrer-Policy", "no-referrer");
}

function webBaseUrl(request: FastifyRequest, env: Env): string | undefined {
  const origin = request.headers.origin;
  if (origin && corsOrigins(env).includes(origin)) {
    return origin;
  }
  return env.WEB_BASE_URL ?? corsOrigins(env)[0];
}

function assertCustomer(request: AuthenticatedRequest): string {
  if (!request.auth || request.auth.kind !== "customer") {
    throw new AppError("AUTH_REQUIRED", "Customer authentication required", 401);
  }
  return request.auth.subject;
}

const orderRoutes: FastifyPluginAsync<OrderRoutesOptions> = async (app, options) => {
  const { env, prisma } = options;
  const service = new OrderService(prisma);
  const guestSessions = new GuestSessionService(prisma);

  app.post(
    "/orders",
    {
      config: {
        rateLimit:
          env.NODE_ENV === "test"
            ? { max: 10_000, timeWindow: 60_000 }
            : { max: 20, timeWindow: 60_000 },
      },
    },
    async (request: AuthenticatedRequest, reply) => {
      const idempotencyKey = getIdempotencyKey(request);
      const body = createOrderSchema.parse(request.body);

      let actorScope: string;
      let guestSessionId: string | null = null;
      let customerAccountId: string | null = null;

      if (request.auth?.kind === "customer") {
        customerAccountId = request.auth.subject;
        actorScope = `CUSTOMER:${customerAccountId}`;
        if (request.cookies["__Host-guest_sid"]) {
          reply.clearCookie("__Host-guest_sid", { path: "/" });
        }
      } else {
        assertAllowedOrigin(request.headers.origin, env);
        const session = await guestSessions.ensure(env, request.cookies["__Host-guest_sid"]);
        guestSessionId = session.id;
        actorScope = `GUEST:${session.id}`;
        if (session.isNew && session.rawCookie) {
          setGuestSessionCookie(reply, session.rawCookie);
        }
      }

      const created = await service.createOrder(body, {
        env,
        idempotencyKey,
        actorScope,
        guestSessionId,
        customerAccountId,
        source: "WEB",
        webBaseUrl: webBaseUrl(request, env),
      });

      noStore(reply);
      return reply.code(201).send(created);
    },
  );

  app.get("/orders/:reference", async (request: AuthenticatedRequest, reply) => {
    const { reference } = referenceParamsSchema.parse(request.params);
    const rawToken = request.headers["x-tracking-token"];
    let order;

    if (typeof rawToken === "string" && rawToken.length > 0) {
      order = await service.findByTrackingToken(env, reference, rawToken);
      if (!order) {
        noStore(reply);
        throw new AppError("TRACKING_INVALID", "Tracking link is invalid", 404);
      }
    } else if (request.auth?.kind === "customer") {
      order = await service.findByReference(reference);
      if (!order || order.customerAccountId !== request.auth.subject) {
        noStore(reply);
        throw new AppError("ORDER_NOT_FOUND", "Order not found", 404);
      }
    } else {
      noStore(reply);
      throw new AppError("TRACKING_INVALID", "Tracking link is invalid", 404);
    }

    noStore(reply);
    return serializeOrder(order);
  });

  app.post(
    "/orders/:reference/tracking-link/resend",
    {
      config: {
        rateLimit:
          env.NODE_ENV === "test"
            ? { max: 10_000, timeWindow: 60_000 }
            : { max: 10, timeWindow: 60_000 },
      },
    },
    async (request: AuthenticatedRequest, reply) => {
      const { reference } = referenceParamsSchema.parse(request.params);
      const order = await service.findByReference(reference);
      if (!order) {
        throw new AppError("ORDER_NOT_FOUND", "Order not found", 404);
      }

      let result: { trackingUrl: string };
      if (request.auth?.kind === "customer") {
        if (order.customerAccountId !== request.auth.subject) {
          throw new AppError("ORDER_NOT_FOUND", "Order not found", 404);
        }
        result = await service.resendTrackingLink(env, order, webBaseUrl(request, env), {});
      } else {
        assertAllowedOrigin(request.headers.origin, env);
        const session = await guestSessions.resolve(env, request.cookies["__Host-guest_sid"]);
        if (!session || order.guestSessionId !== session.id) {
          throw new AppError("ORDER_NOT_FOUND", "Order not found", 404);
        }
        result = await service.resendTrackingLink(env, order, webBaseUrl(request, env), {
          guestSessionId: session.id,
        });
      }

      noStore(reply);
      return reply.send(result);
    },
  );

  app.get(
    "/me/orders",
    { preHandler: requireAuthentication },
    async (request: AuthenticatedRequest) => {
      return service.listByCustomer(assertCustomer(request));
    },
  );

  app.get(
    "/me/orders/:id",
    { preHandler: requireAuthentication },
    async (request: AuthenticatedRequest) => {
      const { id } = uuidParamsSchema.parse(request.params);
      const order = await service.findById(id);
      if (!order || order.customerAccountId !== assertCustomer(request)) {
        throw new AppError("ORDER_NOT_FOUND", "Order not found", 404);
      }
      return serializeOrder(order);
    },
  );

  app.get(
    "/admin/orders",
    { preHandler: [requireAuthentication, requirePermission("orders:read")] },
    async (request) => {
      const query = orderListQuerySchema.parse(request.query);
      return service.listAll({
        orderStatus: query.orderStatus,
        paymentStatus: query.paymentStatus,
        placedFrom: query.placedFrom ? new Date(query.placedFrom) : undefined,
        placedTo: query.placedTo ? new Date(query.placedTo) : undefined,
      });
    },
  );

  app.get(
    "/admin/orders/:id",
    { preHandler: [requireAuthentication, requirePermission("orders:read")] },
    async (request) => {
      const { id } = uuidParamsSchema.parse(request.params);
      const order = await service.findById(id);
      if (!order) {
        throw new AppError("ORDER_NOT_FOUND", "Order not found", 404);
      }
      return serializeStaffOrder(order);
    },
  );

  app.post(
    "/admin/orders/manual",
    { preHandler: [requireAuthentication, requirePermission("orders:create_manual")] },
    async (request: AuthenticatedRequest, reply) => {
      const idempotencyKey = getIdempotencyKey(request);
      const body = createManualOrderSchema.parse(request.body);
      if (!request.auth || request.auth.kind !== "staff") {
        throw new AppError("AUTH_REQUIRED", "Staff authentication required", 401);
      }
      const created = await service.createOrder(body, {
        env,
        idempotencyKey,
        actorScope: `STAFF:${request.auth.subject}`,
        guestSessionId: null,
        customerAccountId: null,
        source: body.source,
        actorStaffId: request.auth.subject,
        webBaseUrl: webBaseUrl(request, env),
      });
      return reply.code(201).send(created);
    },
  );

  app.post(
    "/admin/orders/:id/status",
    { preHandler: [requireAuthentication, requirePermission("orders:status:update")] },
    async (request: AuthenticatedRequest) => {
      const { id } = uuidParamsSchema.parse(request.params);
      const input = orderStatusUpdateSchema.parse(request.body);
      if (!request.auth) {
        throw new AppError("AUTH_REQUIRED", "Staff authentication required", 401);
      }
      return service.changeStatus(id, input.toStatus, input.reason, request.auth.subject);
    },
  );

  app.post(
    "/admin/orders/:id/cancel",
    { preHandler: [requireAuthentication, requirePermission("orders:cancel")] },
    async (request: AuthenticatedRequest) => {
      const { id } = uuidParamsSchema.parse(request.params);
      const input = orderCancelSchema.parse(request.body);
      if (!request.auth) {
        throw new AppError("AUTH_REQUIRED", "Staff authentication required", 401);
      }
      return service.changeStatus(id, "CANCELLED", input.reason, request.auth.subject);
    },
  );

  app.post(
    "/admin/orders/:id/tracking-link/resend",
    {
      preHandler: [requireAuthentication, requirePermission("orders:read")],
      config: {
        rateLimit:
          env.NODE_ENV === "test"
            ? { max: 10_000, timeWindow: 60_000 }
            : { max: 10, timeWindow: 60_000 },
      },
    },
    async (request: AuthenticatedRequest) => {
      const { id } = uuidParamsSchema.parse(request.params);
      if (!request.auth || request.auth.kind !== "staff") {
        throw new AppError("AUTH_REQUIRED", "Staff authentication required", 401);
      }
      const order = await service.findById(id);
      if (!order) {
        throw new AppError("ORDER_NOT_FOUND", "Order not found", 404);
      }
      if (!order.guestSessionId) {
        throw new AppError("TRACKING_INVALID", "Tracking is only available for guest orders", 404);
      }
      return service.resendTrackingLink(env, order, webBaseUrl(request, env), {
        staffUserId: request.auth.subject,
      });
    },
  );
};

export default fp(orderRoutes);
