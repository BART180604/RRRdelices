import type { PrismaClient } from "@prisma/client";
import Fastify, { type FastifyServerOptions } from "fastify";
import cookie from "@fastify/cookie";
import type { Env } from "./config/env.js";
import { createLoggerOptions } from "./common/logger.js";
import corsPlugin from "./plugins/cors.js";
import errorHandlerPlugin from "./plugins/error-handler.js";
import prismaPlugin from "./plugins/prisma.js";
import rateLimitPlugin from "./plugins/rate-limit.js";
import redisPlugin from "./plugins/redis.js";
import authPlugin from "./plugins/auth.js";
import healthRoutes from "./routes/health.js";
import guestRoutes from "./modules/guest/guest.routes.js";
import orderRoutes from "./modules/orders/orders.routes.js";
import paymentRoutes from "./modules/payments/payments.routes.js";
import deliveryRoutes from "./modules/deliveries/deliveries.routes.js";
import wasteRoutes from "./modules/waste/waste.routes.js";
import catalogRoutes from "./modules/catalog/catalog.routes.js";
import catalogAdminRoutes from "./modules/catalog/catalog-admin.routes.js";
import mediaRoutes from "./modules/media/media.routes.js";
import reviewsRoutes from "./modules/reviews/reviews.routes.js";
import loyaltyRoutes from "./modules/loyalty/loyalty.routes.js";
import type { PrismaLike, RedisLike } from "./types/dependencies.js";

interface Dependencies {
  prisma: PrismaLike;
  redis: RedisLike;
}

interface BuildAppOptions {
  env: Env;
  logger?: FastifyServerOptions["logger"];
  dependencies?: Dependencies;
  /** Client Prisma réel : active l'enregistrement automatique des routes métier. */
  prismaClient?: PrismaClient;
  rateLimit?: {
    max: number;
    timeWindow: number;
  };
}

export async function buildApp(options: BuildAppOptions) {
  const app = Fastify({
    logger: options.logger ?? false,
    requestIdHeader: "x-request-id",
  });

  await app.register(errorHandlerPlugin);
  await app.register(cookie);
  await app.register(corsPlugin, { env: options.env });
  await app.register(authPlugin, { env: options.env });
  await app.register(rateLimitPlugin, options.rateLimit ?? {});

  if (options.dependencies) {
    app.decorate("prisma", options.dependencies.prisma);
    app.decorate("redis", options.dependencies.redis);
  } else {
    await app.register(prismaPlugin, { databaseUrl: options.env.DATABASE_URL });
    await app.register(redisPlugin, { redisUrl: options.env.REDIS_URL });
  }

  let prismaClient: PrismaClient | null = options.prismaClient ?? null;
  if (!prismaClient && !options.dependencies) {
    prismaClient = app.prisma as PrismaClient;
  }

  await app.register(healthRoutes);
  if (prismaClient) {
    await app.register(guestRoutes, { env: options.env, prisma: prismaClient });
    await app.register(orderRoutes, { env: options.env, prisma: prismaClient });
    await app.register(paymentRoutes, { prisma: prismaClient });
    await app.register(deliveryRoutes, { prisma: prismaClient });
    await app.register(wasteRoutes, { prisma: prismaClient });
    await app.register(catalogRoutes, { prisma: prismaClient });
    await app.register(catalogAdminRoutes, { prisma: prismaClient, env: options.env });
    await app.register(mediaRoutes, { env: options.env });
    await app.register(reviewsRoutes, { prisma: prismaClient });
    await app.register(loyaltyRoutes, { prisma: prismaClient });
  }
  return app;
}

export function buildServerLogger(env: Env) {
  return createLoggerOptions(env.LOG_LEVEL);
}
