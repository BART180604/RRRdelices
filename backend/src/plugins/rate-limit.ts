import rateLimit from "@fastify/rate-limit";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";

interface RateLimitOptions {
  max?: number;
  timeWindow?: number;
}

const rateLimitPlugin: FastifyPluginAsync<RateLimitOptions> = async (app, options) => {
  await app.register(rateLimit, {
    global: true,
    max: options.max ?? 100,
    timeWindow: options.timeWindow ?? 60_000,
  });
};

export default fp(rateLimitPlugin);
