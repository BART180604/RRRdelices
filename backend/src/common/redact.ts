/**
 * Rédaction minimale des textes libres avant écriture dans AuditLog :
 * aucun fragment de lien (#t=...), jeton opaque, email ou numéro de téléphone.
 */
export function redactForAudit(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  return value
    .replace(/#t=[A-Za-z0-9_-]+/g, "#t=[REDACTED]")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[REDACTED]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[EMAIL_REDACTED]")
    .replace(/\+?\d[\d\s().-]{5,}\d/g, "[PHONE_REDACTED]")
    .slice(0, 500);
}
