import cors from "@fastify/cors";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { corsOrigins, type Env } from "../config/env.js";

interface CorsOptions {
  env: Env;
}

const corsPlugin: FastifyPluginAsync<CorsOptions> = async (app, options) => {
  await app.register(cors, {
    origin: corsOrigins(options.env),
    methods: ["GET", "HEAD", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Authorization",
      "Content-Type",
      "Idempotency-Key",
      "X-Request-Id",
      "X-Tracking-Token",
    ],
    credentials: true,
  });
};

export default fp(corsPlugin);
