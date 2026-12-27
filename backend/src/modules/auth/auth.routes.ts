import type { PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import type { Env } from "../../config/env.js";
import type { Mailer } from "../../common/mailer.js";
import { requireAuthentication, type AuthenticatedRequest } from "../../common/authorization.js";
import { AppError } from "../../common/errors.js";
import { AuthService } from "./auth.service.js";
import {
  customerLoginSchema,
  customerOtpVerifySchema,
  customerRegisterSchema,
  refreshSchema,
  staffLoginSchema,
} from "./auth.schemas.js";

interface AuthRoutesOptions {
  env: Env;
  prisma: PrismaClient;
  mailer: Mailer;
}

const authRoutes: FastifyPluginAsync<AuthRoutesOptions> = async (app, options) => {
  const service = new AuthService({
    prisma: options.prisma,
    env: options.env,
    mailer: options.mailer,
  });

  app.post("/auth/customer/register", async (request, reply) => {
    const input = customerRegisterSchema.parse(request.body);
    await service.registerCustomer(input);
    return reply.code(202).send({
      status: "otp_sent",
      challengeExpiresIn: options.env.OTP_TTL_SECONDS,
    });
  });

  app.post("/auth/customer/login", async (request, reply) => {
    const input = customerLoginSchema.parse(request.body);
    await service.requestCustomerLogin(input);
    return reply.code(202).send({
      status: "otp_sent",
      challengeExpiresIn: options.env.OTP_TTL_SECONDS,
    });
  });

  app.post("/auth/customer/otp/verify", async (request, reply) => {
    const input = customerOtpVerifySchema.parse(request.body);
    const result = await service.verifyCustomerOtp(input);
    setRefreshCookie(reply, result.tokens.refreshToken, options.env);

    return reply.send({
      accessToken: result.tokens.accessToken,
      expiresIn: result.tokens.expiresIn,
      profile: result.profile,
      refreshToken: isMobile(request) ? result.tokens.refreshToken : undefined,
    });
  });

  app.post("/auth/customer/refresh", async (request, reply) => {
    const input = refreshSchema.parse(request.body ?? {});
    const refreshToken = request.cookies.refresh_token ?? input.refreshToken;
    if (!refreshToken) {
      throw new AppError("AUTH_REFRESH_INVALID", "Refresh token is required", 401);
    }
    if (request.cookies.refresh_token) {
      assertAllowedOrigin(request.headers.origin, options.env);
    }

    const result = await service.refreshCustomer(refreshToken);
    setRefreshCookie(reply, result.tokens.refreshToken, options.env);

    return reply.send({
      accessToken: result.tokens.accessToken,
      expiresIn: result.tokens.expiresIn,
      profile: result.profile,
      refreshToken: isMobile(request) ? result.tokens.refreshToken : undefined,
    });
  });

  app.post("/auth/customer/logout", async (request, reply) => {
    const input = refreshSchema.parse(request.body ?? {});
    const refreshToken = request.cookies.refresh_token ?? input.refreshToken;
    if (!refreshToken) {
      throw new AppError("AUTH_REFRESH_INVALID", "Refresh token is required", 401);
    }
    if (request.cookies.refresh_token) {
      assertAllowedOrigin(request.headers.origin, options.env);
    }

    await service.logoutCustomer(refreshToken);
    clearRefreshCookie(reply, options.env);
    return reply.code(204).send();
  });

  app.get(
    "/auth/customer/me",
    { preHandler: requireAuthentication },
    async (request: AuthenticatedRequest, reply) => {
      if (!request.auth || request.auth.kind !== "customer") {
        return reply.code(401).send({
          error: {
            code: "AUTH_REQUIRED",
            message: "Authentication required",
          },
        });
      }
      return service.customerMe(request.auth.subject);
    },
  );

  app.post("/auth/staff/login", async (request, reply) => {
    const input = staffLoginSchema.parse(request.body);
    const result = await service.staffLogin(input);
    setRefreshCookie(reply, result.tokens.refreshToken, options.env);

    return reply.send({
      accessToken: result.tokens.accessToken,
      expiresIn: result.tokens.expiresIn,
      profile: result.profile,
      refreshToken: isMobile(request) ? result.tokens.refreshToken : undefined,
    });
  });

  app.post("/auth/staff/refresh", async (request, reply) => {
    const input = refreshSchema.parse(request.body ?? {});
    const refreshToken = request.cookies.refresh_token ?? input.refreshToken;
    if (!refreshToken) {
      throw new AppError("AUTH_REFRESH_INVALID", "Refresh token is required", 401);
    }
    if (request.cookies.refresh_token) {
      assertAllowedOrigin(request.headers.origin, options.env);
    }

    const result = await service.refreshStaff(refreshToken);
    setRefreshCookie(reply, result.tokens.refreshToken, options.env);
    return reply.send({
      accessToken: result.tokens.accessToken,
      expiresIn: result.tokens.expiresIn,
      profile: result.profile,
      refreshToken: isMobile(request) ? result.tokens.refreshToken : undefined,
    });
  });

  app.post("/auth/staff/logout", async (request, reply) => {
    const input = refreshSchema.parse(request.body ?? {});
    const refreshToken = request.cookies.refresh_token ?? input.refreshToken;
    if (!refreshToken) {
      throw new AppError("AUTH_REFRESH_INVALID", "Refresh token is required", 401);
    }
    if (request.cookies.refresh_token) {
      assertAllowedOrigin(request.headers.origin, options.env);
    }

    await service.logoutStaff(refreshToken);
    clearRefreshCookie(reply, options.env);
    return reply.code(204).send();
  });

  app.get(
    "/auth/staff/me",
    { preHandler: requireAuthentication },
    async (request: AuthenticatedRequest, reply) => {
      if (!request.auth || request.auth.kind !== "staff") {
        return reply.code(401).send({
          error: {
            code: "AUTH_REQUIRED",
            message: "Authentication required",
          },
        });
      }
      return service.staffMe(request.auth.subject);
    },
  );
};

function setRefreshCookie(reply: FastifyReply, token: string, env: Env) {
  reply.setCookie("refresh_token", token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/auth",
    maxAge: env.REFRESH_TOKEN_TTL_SECONDS,
  });
}

function clearRefreshCookie(reply: FastifyReply, env: Env) {
  reply.clearCookie("refresh_token", {
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/auth",
  });
}

function isMobile(request: FastifyRequest): boolean {
  return request.headers["x-client-type"] === "mobile";
}

function assertAllowedOrigin(origin: string | undefined, env: Env): void {
  const allowed = env.CORS_ORIGINS.split(",").map((value) => value.trim());
  if (!origin || !allowed.includes(origin)) {
    throw new AppError("CSRF_ORIGIN_REJECTED", "Origin rejected", 403);
  }
}

export default fp(authRoutes);
