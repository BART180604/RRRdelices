import { AppError, type ErrorCode } from "./errors.js";

interface ErrorWithMeta {
  code?: unknown;
  message?: unknown;
  meta?: { message?: unknown; target?: unknown };
}

/**
 * Traduit les erreurs PostgreSQL / Prisma (contraintes, triggers, index partiels)
 * en erreurs API stables, sans exposer les détails SQL au client.
 */
export function translateDatabaseError(error: unknown): never {
  const candidate = error as ErrorWithMeta;
  const text = [
    typeof candidate?.message === "string" ? candidate.message : "",
    typeof candidate?.meta?.message === "string" ? candidate.meta.message : "",
    typeof candidate?.meta?.target === "string" ? candidate.meta.target : "",
  ].join(" ");

  const mapped = mapConstraintText(text, candidate?.code);
  if (mapped) {
    throw new AppError(mapped.code, mapped.message, mapped.statusCode);
  }

  throw error;
}

function mapConstraintText(
  text: string,
  code: unknown,
): { code: ErrorCode; message: string; statusCode: number } | null {
  const constraintMessage = (code: ErrorCode, message: string, statusCode: number) => ({
    code,
    message,
    statusCode,
  });

  if (
    text.includes("DELIVERY_WITHOUT_DELIVERY") ||
    text.includes("PICKUP_WITH_DELIVERY") ||
    text.includes("MULTIPLE_DELIVERIES_FOR_ORDER") ||
    text.includes("DELIVERY_ON_PICKUP_ORDER") ||
    text.includes("DELIVERY_ORDER_ID_IMMUTABLE") ||
    text.includes("DELIVERY_DELETE_FORBIDDEN")
  ) {
    return constraintMessage(
      "ORDER_DELIVERY_INVARIANT_VIOLATION",
      "Order/Delivery invariant violation",
      422,
    );
  }

  if (text.includes("REFUND_EXCEEDS_REMAINING")) {
    return constraintMessage(
      "REFUND_EXCEEDS_REMAINING",
      "Refund exceeds remaining amount",
      422,
    );
  }

  if (text.includes("PAYMENT_ORIGIN_INVALID")) {
    return constraintMessage("PAYMENT_ORIGIN_INVALID", "Invalid payment origin", 422);
  }

  if (text.includes("PAYMENT_IMMUTABLE") || text.includes("order_status_history_immutable")) {
    return constraintMessage("PAYMENT_IMMUTABLE", "Ledger is append-only", 409);
  }

  if (text.includes("payment_terminal_outcome_key")) {
    return constraintMessage(
      "PAYMENT_TERMINAL_ALREADY_RECORDED",
      "A terminal outcome is already recorded for this attempt",
      409,
    );
  }

  if (text.includes("payment_provider_reference_key")) {
    return constraintMessage(
      "PAYMENT_TERMINAL_ALREADY_RECORDED",
      "This provider reference is already recorded",
      409,
    );
  }

  if (text.includes("idempotency_record_operation_actor_scope_key_key")) {
    return constraintMessage(
      "IDEMPOTENCY_IN_PROGRESS",
      "Idempotency key is currently in progress",
      409,
    );
  }

  if (code === "P2002" && text.includes("order_reference_code_key")) {
    return constraintMessage("CONFLICT", "Order reference collision", 409);
  }

  return null;
}
