import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { v2 as cloudinary } from "cloudinary";
import { fileTypeFromBuffer } from "file-type";
import { AppError } from "../../common/errors.js";
import type { Env } from "../../config/env.js";

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PRODUCT_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

const CLOUDINARY_UPLOAD_PREFIX = "https://api-eu.cloudinary.com";
const PRODUCT_IMAGE_FOLDER = "triple-r-delices/products";

export interface ValidatedProductImage {
  format: "jpg" | "png" | "webp";
  mimeType: (typeof ALLOWED_PRODUCT_IMAGE_MIME_TYPES)[number];
}

export interface UploadedProductImage {
  publicId: string;
  secureUrl: string;
  format: string;
  bytes: number;
  width: number;
  height: number;
}

export async function validateProductImage(
  buffer: Buffer,
  declaredMimeType: string,
): Promise<ValidatedProductImage> {
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_PRODUCT_IMAGE_BYTES) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Image must be between 1 byte and ${MAX_PRODUCT_IMAGE_BYTES} bytes`,
      413,
      { maxFileSizeBytes: MAX_PRODUCT_IMAGE_BYTES },
    );
  }

  const detected = await fileTypeFromBuffer(buffer);
  if (!detected || !isAllowedMimeType(detected.mime) || detected.mime !== declaredMimeType) {
    throw new AppError("VALIDATION_ERROR", "Only JPEG, PNG and WebP image files are accepted", 415);
  }

  switch (detected.mime) {
    case "image/jpeg":
      return { format: "jpg", mimeType: "image/jpeg" };
    case "image/png":
      return { format: "png", mimeType: "image/png" };
    case "image/webp":
      return { format: "webp", mimeType: "image/webp" };
    default:
      throw new AppError("VALIDATION_ERROR", "Unsupported image format", 415);
  }
}

function isAllowedMimeType(mimeType: string): mimeType is ValidatedProductImage["mimeType"] {
  return ALLOWED_PRODUCT_IMAGE_MIME_TYPES.some((allowedMimeType) => allowedMimeType === mimeType);
}

export async function uploadProductImage(env: Env, buffer: Buffer): Promise<UploadedProductImage> {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new AppError("SERVICE_UNAVAILABLE", "Image storage is not configured", 503);
  }

  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    upload_prefix: CLOUDINARY_UPLOAD_PREFIX,
    secure: true,
    urlAnalytics: false,
  });

  return new Promise<UploadedProductImage>((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: "image",
        public_id: `${PRODUCT_IMAGE_FOLDER}/${randomUUID()}`,
        asset_folder: PRODUCT_IMAGE_FOLDER,
        use_filename: false,
        unique_filename: false,
        overwrite: false,
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
        transformation: {
          width: 2400,
          height: 2400,
          crop: "limit",
          quality: "auto",
          format: "webp",
          flags: "strip_profile",
        },
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        if (!result) {
          reject(new Error("Cloudinary returned no image result"));
          return;
        }
        resolve({
          publicId: result.public_id,
          secureUrl: result.secure_url,
          format: result.format,
          bytes: result.bytes,
          width: result.width,
          height: result.height,
        });
      },
    );

    uploadStream.on("error", reject);
    Readable.from([buffer]).pipe(uploadStream);
  });
}
