import type { FastifyReply, FastifyRequest } from "fastify";
import type { AccessTokenClaims } from "./tokens.js";

export interface AuthenticatedRequest extends FastifyRequest {
  auth?: AccessTokenClaims & {
    subject: string;
  };
}

export async function requireAuthentication(
  request: AuthenticatedRequest,
  reply: FastifyReply,
): Promise<void> {
  if (!request.auth) {
    await reply.code(401).send({
      error: {
        code: "AUTH_REQUIRED",
        message: "Authentication required",
      },
    });
  }
}

export function requirePermission(permission: string) {
  return async (request: AuthenticatedRequest, reply: FastifyReply): Promise<void> => {
    if (!request.auth || request.auth.kind !== "staff") {
      await reply.code(401).send({
        error: {
          code: "AUTH_REQUIRED",
          message: "Authentication required",
        },
      });
      return;
    }

    if (!request.auth.permissions?.includes(permission)) {
      await reply.code(403).send({
        error: {
          code: "FORBIDDEN",
          message: "Permission denied",
        },
      });
    }
  };
}
