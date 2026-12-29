import { getAccessToken } from "./auth-session";
import { getStaffAccessToken } from "./staff-session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export interface ProductImageUploadResult {
  publicId: string;
  secureUrl: string;
  format: string;
  bytes: number;
  width: number;
  height: number;
  sourceFormat: "jpg" | "png" | "webp";
}

export async function uploadCatalogImage(
  file: File,
  attestations: { rightsConfirmed: boolean; noPersonalDataConfirmed: boolean },
): Promise<ProductImageUploadResult> {
  if (file.size === 0 || file.size > MAX_PRODUCT_IMAGE_BYTES) {
    throw new Error("Choisissez une image de 5 Mio maximum.");
  }
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error("Formats acceptés : JPEG, PNG et WebP.");
  }
  if (!attestations.rightsConfirmed || !attestations.noPersonalDataConfirmed) {
    throw new Error(
      "Confirmez les droits d’utilisation et l’absence de données personnelles.",
    );
  }

  const accessToken = getStaffAccessToken() ?? getAccessToken();
  if (!accessToken) {
    throw new Error("Connectez-vous avec un compte du personnel autorisé.");
  }

  const body = new FormData();
  body.append("image", file, "product-image");
  body.append("rightsConfirmed", String(attestations.rightsConfirmed));
  body.append(
    "noPersonalDataConfirmed",
    String(attestations.noPersonalDataConfirmed),
  );

  const response = await fetch(`${API_URL}/admin/media/images`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body,
  });
  const responseBody: unknown = await response.json();

  if (!response.ok) {
    const message = getErrorMessage(responseBody);
    throw new Error(message ?? `Échec de l’envoi (HTTP ${response.status}).`);
  }

  if (!isProductImageUploadResult(responseBody)) {
    throw new Error("Réponse invalide du service d’envoi d’images.");
  }
  return responseBody;
}

function getErrorMessage(payload: unknown): string | undefined {
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("error" in payload)
  ) {
    return undefined;
  }
  const error = payload.error;
  if (typeof error !== "object" || error === null || !("message" in error)) {
    return undefined;
  }
  return typeof error.message === "string" ? error.message : undefined;
}

function isProductImageUploadResult(
  value: unknown,
): value is ProductImageUploadResult {
  if (typeof value !== "object" || value === null) return false;
  const result = value as Record<string, unknown>;
  return (
    typeof result.publicId === "string" &&
    typeof result.secureUrl === "string" &&
    typeof result.format === "string" &&
    typeof result.bytes === "number" &&
    typeof result.width === "number" &&
    typeof result.height === "number" &&
    (result.sourceFormat === "jpg" ||
      result.sourceFormat === "png" ||
      result.sourceFormat === "webp")
  );
}
