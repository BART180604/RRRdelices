import multipart from "@fastify/multipart";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import {
  requireAuthentication,
  requirePermission,
  type AuthenticatedRequest,
} from "../../common/authorization.js";
import { assertAllowedOrigin } from "../../common/csrf.js";
import { AppError } from "../../common/errors.js";
import type { Env } from "../../config/env.js";
import {
  MAX_PRODUCT_IMAGE_BYTES,
  uploadProductImage,
  validateProductImage,
  type UploadedProductImage,
} from "./media.service.js";

interface MediaRoutesOptions {
  env: Env;
  uploadImage?: (buffer: Buffer) => Promise<UploadedProductImage>;
}

const mediaRoutes: FastifyPluginAsync<MediaRoutesOptions> = async (app, options) => {
  await app.register(multipart, {
    limits: {
      fileSize: MAX_PRODUCT_IMAGE_BYTES,
      files: 1,
      fields: 2,
      parts: 3,
      fieldNameSize: 32,
      fieldSize: 5,
    },
  });

  app.post(
    "/admin/media/images",
    {
      preHandler: [requireAuthentication, requirePermission("catalog:write")],
      config: {
        rateLimit:
          options.env.NODE_ENV === "test"
            ? { max: 10_000, timeWindow: 60_000 }
            : { max: 10, timeWindow: 60_000 },
      },
    },
    async (request: AuthenticatedRequest, reply) => {
      assertAllowedOrigin(request.headers.origin, options.env);

      if (
        !options.uploadImage &&
        (!options.env.CLOUDINARY_CLOUD_NAME ||
          !options.env.CLOUDINARY_API_KEY ||
          !options.env.CLOUDINARY_API_SECRET)
      ) {
        throw new AppError("SERVICE_UNAVAILABLE", "Image storage is not configured", 503);
      }

      let buffer: Buffer | null = null;
      let declaredMimeType = "";
      let rightsConfirmed = false;
      let noPersonalDataConfirmed = false;

      try {
        for await (const part of request.parts()) {
          if (part.type === "file") {
            if (part.fieldname !== "image" || buffer !== null) {
              throw new AppError("VALIDATION_ERROR", "Upload must contain one image field", 400);
            }
            declaredMimeType = part.mimetype;
            buffer = await part.toBuffer();
            continue;
          }

          if (part.fieldname === "rightsConfirmed") {
            rightsConfirmed = part.value === "true";
          } else if (part.fieldname === "noPersonalDataConfirmed") {
            noPersonalDataConfirmed = part.value === "true";
          } else {
            throw new AppError("VALIDATION_ERROR", "Unexpected upload field", 400);
          }
        }
      } catch (error) {
        if (error instanceof app.multipartErrors.RequestFileTooLargeError) {
          throw new AppError(
            "VALIDATION_ERROR",
            `Image exceeds the ${MAX_PRODUCT_IMAGE_BYTES}-byte upload limit`,
            413,
            { maxFileSizeBytes: MAX_PRODUCT_IMAGE_BYTES },
          );
        }
        throw error;
      }

      if (!buffer) {
        throw new AppError("VALIDATION_ERROR", "An image file is required", 400);
      }
      if (!rightsConfirmed || !noPersonalDataConfirmed) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Confirm image usage rights and absence of personal data",
          422,
        );
      }

      const validatedImage = await validateProductImage(buffer, declaredMimeType);
      const sendToCloudinary =
        options.uploadImage ??
        ((imageBuffer: Buffer) => uploadProductImage(options.env, imageBuffer));

      let uploaded: UploadedProductImage;
      try {
        uploaded = await sendToCloudinary(buffer);
      } catch (error) {
        request.log.error(
          { provider: "cloudinary", errorName: error instanceof Error ? error.name : "unknown" },
          "Cloudinary image upload failed",
        );
        throw new AppError("SERVICE_UNAVAILABLE", "Image upload failed", 503);
      }

      reply.header("Cache-Control", "no-store");
      reply.header("Referrer-Policy", "no-referrer");
      return reply.code(201).send({
        ...uploaded,
        sourceFormat: validatedImage.format,
      });
    },
  );
};

export default fp(mediaRoutes);
