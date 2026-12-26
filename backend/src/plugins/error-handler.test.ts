import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { AppError } from "../common/errors.js";
import errorHandlerPlugin from "./error-handler.js";

describe("errorHandlerPlugin", () => {
  it("returns the stable error envelope", async () => {
    const app = Fastify();
    await app.register(errorHandlerPlugin);
    app.get("/failure", async () => {
      throw new AppError("CONFLICT", "The operation conflicts", 409, {
        resource: "order",
      });
    });

    const response = await app.inject({ method: "GET", url: "/failure" });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({
      error: {
        code: "CONFLICT",
        message: "The operation conflicts",
        details: { resource: "order" },
      },
    });

    await app.close();
  });

  it("does not expose an unexpected error", async () => {
    const app = Fastify();
    await app.register(errorHandlerPlugin);
    app.get("/failure", async () => {
      throw new Error("database password");
    });

    const response = await app.inject({ method: "GET", url: "/failure" });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred",
      },
    });

    await app.close();
  });
});
