import { Writable } from "node:stream";
import pino from "pino";
import { describe, expect, it } from "vitest";
import { createLoggerOptions } from "./logger.js";

describe("createLoggerOptions", () => {
  it("redacts credentials, tracking tokens and sensitive bodies", () => {
    const chunks: string[] = [];
    const stream = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(chunk.toString());
        callback();
      },
    });
    const options = createLoggerOptions("info");
    const logger = pino(
      {
        level: options.level,
        redact: options.redact,
      },
      stream,
    );

    logger.info({
      req: {
        headers: {
          authorization: "Bearer super-secret",
          "x-tracking-token": "tracking-secret",
          cookie: "__Host-guest_sid=secret",
        },
      },
      password: "password-secret",
      raw_token: "raw-token-secret",
      trackingUrl: "https://example.test/suivi#t=secret",
    });

    const output = chunks.join("");
    expect(output).not.toContain("super-secret");
    expect(output).not.toContain("tracking-secret");
    expect(output).not.toContain("__Host-guest_sid=secret");
    expect(output).not.toContain("password-secret");
    expect(output).not.toContain("raw-token-secret");
    expect(output).not.toContain("https://example.test/suivi");
    expect(output).toContain("[REDACTED]");
  });
});
