import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export function generateOtpCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashOtpCode(secret: string, code: string): string {
  return createHmac("sha256", secret).update(code).digest("hex");
}

export function verifyOtpCode(secret: string, code: string, codeHash: string): boolean {
  const actual = Buffer.from(hashOtpCode(secret, code), "hex");
  const expected = Buffer.from(codeHash, "hex");

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
