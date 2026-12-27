import type { FastifyError, FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { ZodError } from "zod";
import { AppError } from "../common/errors.js";

const errorHandlerPlugin: FastifyPluginAsync = async (app) => {
  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof AppError) {
      const body: {
        error: {
          code: string;
          message: string;
          details?: Record<string, unknown>;
        };
      } = {
        error: {
          code: error.code,
          message: error.message,
        },
      };

      if (error.details) {
        body.error.details = error.details;
      }

      return reply.code(error.statusCode).send(body);
    }

    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: "The request is invalid",
          details: { issues: error.issues },
        },
      });
    }

    if (error.validation) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: "The request is invalid",
          details: { issues: error.validation },
        },
      });
    }

    if (error.statusCode === 429) {
      return reply.code(429).send({
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests",
        },
      });
    }

    request.log.error({ err: error, requestId: request.id }, "Unhandled request error");
    return reply.code(500).send({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred",
      },
    });
  });
};

export default fp(errorHandlerPlugin);
