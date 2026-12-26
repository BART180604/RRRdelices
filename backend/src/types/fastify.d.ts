import type { PrismaLike, RedisLike } from "./dependencies.js";

declare module "fastify" {
  interface FastifyInstance {
    prisma: PrismaLike;
    redis: RedisLike;
  }
}
