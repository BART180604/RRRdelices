import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";

const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get("/health/live", async () => ({
    status: "ok",
  }));

  app.get("/health/ready", async (_request, reply) => {
    let postgres = "up";
    let redis = "up";

    try {
      await app.prisma.$queryRawUnsafe("SELECT 1");
    } catch {
      postgres = "down";
    }

    if (postgres === "down") {
      return reply.code(503).send({
        status: "unavailable",
        dependencies: {
          postgres,
          redis: "unknown",
        },
      });
    }

    try {
      if (app.redis.status === "wait") {
        await app.redis.connect();
      }
      const pong = await app.redis.ping();
      if (pong !== "PONG") {
        redis = "down";
      }
    } catch {
      redis = "down";
    }

    if (redis === "down") {
      return reply.code(200).send({
        status: "degraded",
        dependencies: {
          postgres,
          redis,
        },
      });
    }

    return reply.code(200).send({
      status: "ready",
      dependencies: {
        postgres,
        redis,
      },
    });
  });
};

export default fp(healthRoutes);
