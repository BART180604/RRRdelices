import type { PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync, FastifyReply } from "fastify";
import fp from "fastify-plugin";
import { assertAllowedOrigin } from "../../common/csrf.js";
import type { Env } from "../../config/env.js";
import { GUEST_SESSION_TTL_SECONDS } from "../../config/ttl.js";
import { GuestSessionService } from "./guest.service.js";

interface GuestRoutesOptions {
  env: Env;
  prisma: PrismaClient;
}

export function setGuestSessionCookie(
  reply: FastifyReply,
  rawCookie: string,
  ttlSeconds = GUEST_SESSION_TTL_SECONDS,
): void {
  reply.setCookie("__Host-guest_sid", rawCookie, {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
    maxAge: ttlSeconds,
  });
}

const guestRoutes: FastifyPluginAsync<GuestRoutesOptions> = async (app, options) => {
  const service = new GuestSessionService(options.prisma);

  app.post(
    "/guest-session/init",
    {
      config: {
        rateLimit:
          options.env.NODE_ENV === "test"
            ? { max: 10_000, timeWindow: 60_000 }
            : { max: 20, timeWindow: 60_000 },
      },
    },
    async (request, reply) => {
      assertAllowedOrigin(request.headers.origin, options.env);
      const created = await service.init(options.env);
      setGuestSessionCookie(reply, created.rawCookie);
      return reply.code(201).send({
        status: "ready",
        expiresAt: created.expiresAt.toISOString(),
      });
    },
  );
};

export default fp(guestRoutes);
