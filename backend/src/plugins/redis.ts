import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { Redis } from "ioredis";

interface RedisOptions {
  redisUrl: string;
}

const redisPlugin: FastifyPluginAsync<RedisOptions> = async (app, options) => {
  const redis = new Redis(options.redisUrl, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
  });

  redis.on("error", () => {
    // The health endpoint reports Redis as unavailable.
  });

  app.decorate("redis", redis);
  app.addHook("onClose", async () => {
    redis.disconnect();
  });
};

export default fp(redisPlugin);
