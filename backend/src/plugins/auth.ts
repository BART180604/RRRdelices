import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import type { Env } from "../config/env.js";
import type { AuthenticatedRequest } from "../common/authorization.js";
import { verifyAccessToken } from "../common/tokens.js";

interface AuthPluginOptions {
  env: Env;
}

const authPlugin: FastifyPluginAsync<AuthPluginOptions> = async (app, options) => {
  app.decorateRequest("auth", undefined);

  app.addHook("onRequest", async (request: FastifyRequest) => {
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      return;
    }

    try {
      const payload = await verifyAccessToken(
        options.env.ACCESS_TOKEN_SECRET,
        header.slice(7),
        options.env.JWT_ISSUER,
        options.env.JWT_AUDIENCE,
      );
      if (!payload.sub || !payload.kind) {
        return;
      }

      (request as AuthenticatedRequest).auth = {
        ...payload,
        subject: payload.sub,
      };
    } catch {
      return;
    }
  });
};

export default fp(authPlugin);
