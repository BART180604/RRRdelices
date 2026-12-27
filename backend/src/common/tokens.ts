import { createHmac, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";

export interface AccessTokenClaims extends JWTPayload {
  kind: "staff" | "customer";
  permissions?: string[];
}

export async function createAccessToken(
  secret: string,
  subject: string,
  kind: "staff" | "customer",
  permissions: string[],
  issuer: string,
  audience: string,
  ttlSeconds: number,
): Promise<string> {
  const secretKey = new TextEncoder().encode(secret);

  return new SignJWT({
    kind,
    permissions,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject(subject)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(secretKey);
}

export async function verifyAccessToken(
  secret: string,
  token: string,
  issuer: string,
  audience: string,
): Promise<AccessTokenClaims> {
  const secretKey = new TextEncoder().encode(secret);
  const result = await jwtVerify(token, secretKey, {
    issuer,
    audience,
    algorithms: ["HS256"],
  });

  return result.payload as AccessTokenClaims;
}

export function createOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashOpaqueToken(secret: string, token: string): string {
  return createHmac("sha256", secret).update(token).digest("hex");
}
