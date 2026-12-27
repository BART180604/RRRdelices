import Fastify from "fastify";
import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../common/errors.js";
import type { AuthenticatedRequest } from "../../common/authorization.js";
import { parseEnv } from "../../config/env.js";
import errorHandlerPlugin from "../../plugins/error-handler.js";
import mediaRoutes from "./media.routes.js";
import { MAX_PRODUCT_IMAGE_BYTES, validateProductImage } from "./media.service.js";

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const uploadResult = {
  publicId: "triple-r-delices/products/asset-id",
  secureUrl: "https://res.cloudinary.com/test-cloud/image/upload/asset.webp",
  format: "webp",
  bytes: 42,
  width: 1200,
  height: 800,
};

const env = parseEnv({
  DATABASE_URL: "postgresql://test:test@localhost:5432/test",
  REDIS_URL: "redis://localhost:6379",
  PORT: "3000",
  BUSINESS_TIMEZONE: "Africa/Porto-Novo",
  REFRESH_TOKEN_SECRET: "r".repeat(32),
  ACCESS_TOKEN_SECRET: "a".repeat(32),
  OTP_SECRET: "o".repeat(32),
  SMTP_URL: "smtp://localhost:1025",
  SMTP_FROM: "noreply@example.test",
  TRACKING_TOKEN_SECRET_V1: "t".repeat(32),
  IDEMPOTENCY_SCOPE_SECRET: "i".repeat(32),
  CORS_ORIGINS: "http://localhost:3000",
  NODE_ENV: "test",
  CLOUDINARY_CLOUD_NAME: "test-cloud",
  CLOUDINARY_API_KEY: "test-key",
  CLOUDINARY_API_SECRET: "c".repeat(32),
});

function multipartPayload(
  file: Buffer,
  contentType = "image/jpeg",
  rightsConfirmed = "true",
  noPersonalDataConfirmed = "true",
): { boundary: string; payload: Buffer } {
  const boundary = "triple-r-test-boundary";
  const sections = [
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="private-name.jpg"\r\nContent-Type: ${contentType}\r\n\r\n`,
    ),
    file,
    Buffer.from(
      `\r\n--${boundary}\r\nContent-Disposition: form-data; name="rightsConfirmed"\r\n\r\n${rightsConfirmed}\r\n--${boundary}\r\nContent-Disposition: form-data; name="noPersonalDataConfirmed"\r\n\r\n${noPersonalDataConfirmed}\r\n--${boundary}--\r\n`,
    ),
  ];
  return { boundary, payload: Buffer.concat(sections) };
}

async function buildMediaTestApp(uploadImage: (buffer: Buffer) => Promise<typeof uploadResult>) {
  const app = Fastify({ logger: false });
  app.decorateRequest("auth", undefined);
  app.addHook("onRequest", async (request) => {
    (request as AuthenticatedRequest).auth = {
      kind: "staff",
      subject: "staff-test",
      permissions: ["catalog:write"],
    };
  });
  await app.register(errorHandlerPlugin);
  await app.register(mediaRoutes, { env, uploadImage });
  await app.ready();
  return app;
}

describe("product image upload validation", () => {
  it("accepts matching image bytes and rejects spoofed MIME types", async () => {
    await expect(validateProductImage(jpeg, "image/jpeg")).resolves.toEqual({
      format: "jpg",
      mimeType: "image/jpeg",
    });
    await expect(
      validateProductImage(
        Buffer.concat([jpeg, Buffer.alloc(MAX_PRODUCT_IMAGE_BYTES - jpeg.length)]),
        "image/jpeg",
      ),
    ).resolves.toMatchObject({ format: "jpg" });
    await expect(validateProductImage(jpeg, "image/png")).rejects.toBeInstanceOf(AppError);
    await expect(
      validateProductImage(
        Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"),
        "image/svg+xml",
      ),
    ).rejects.toBeInstanceOf(AppError);
    await expect(
      validateProductImage(Buffer.alloc(MAX_PRODUCT_IMAGE_BYTES + 1), "image/jpeg"),
    ).rejects.toMatchObject({ statusCode: 413 });
  });

  it("proxies a permitted upload and returns only the public asset details", async () => {
    const uploadImage = vi.fn(async () => uploadResult);
    const app = await buildMediaTestApp(uploadImage);
    const { boundary, payload } = multipartPayload(jpeg);

    try {
      const response = await app.inject({
        method: "POST",
        url: "/admin/media/images",
        headers: {
          origin: "http://localhost:3000",
          "content-type": `multipart/form-data; boundary=${boundary}`,
        },
        payload,
      });

      expect(response.statusCode).toBe(201);
      expect(response.json()).toMatchObject({
        publicId: uploadResult.publicId,
        secureUrl: uploadResult.secureUrl,
        sourceFormat: "jpg",
      });
      expect(response.headers["cache-control"]).toBe("no-store");
      expect(uploadImage).toHaveBeenCalledWith(jpeg);
    } finally {
      await app.close();
    }
  });

  it("rejects oversized uploads before calling Cloudinary", async () => {
    const uploadImage = vi.fn(async () => uploadResult);
    const app = await buildMediaTestApp(uploadImage);
    const oversizedImage = Buffer.concat([
      jpeg,
      Buffer.alloc(MAX_PRODUCT_IMAGE_BYTES + 1 - jpeg.length),
    ]);
    const { boundary, payload } = multipartPayload(oversizedImage);

    try {
      const response = await app.inject({
        method: "POST",
        url: "/admin/media/images",
        headers: {
          origin: "http://localhost:3000",
          "content-type": `multipart/form-data; boundary=${boundary}`,
        },
        payload,
      });

      expect(response.statusCode).toBe(413);
      expect(uploadImage).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it("requires rights and personal-data attestations", async () => {
    const uploadImage = vi.fn(async () => uploadResult);
    const app = await buildMediaTestApp(uploadImage);
    const { boundary, payload } = multipartPayload(jpeg, "image/jpeg", "false");

    try {
      const response = await app.inject({
        method: "POST",
        url: "/admin/media/images",
        headers: {
          origin: "http://localhost:3000",
          "content-type": `multipart/form-data; boundary=${boundary}`,
        },
        payload,
      });

      expect(response.statusCode).toBe(422);
      expect(uploadImage).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});
