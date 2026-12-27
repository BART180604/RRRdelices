export type ErrorCode =
  | "AUTH_REQUIRED"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "AUTH_INVALID_CREDENTIALS"
  | "AUTH_ACCOUNT_DISABLED"
  | "AUTH_ACCOUNT_NOT_FOUND"
  | "AUTH_REFRESH_INVALID"
  | "OTP_INVALID"
  | "CSRF_ORIGIN_REJECTED"
  | "STAFF_LAST_OWNER"
  | "STAFF_NOT_FOUND"
  | "STAFF_IDENTIFIER_CONFLICT"
  | "IDEMPOTENCY_KEY_REQUIRED"
  | "IDEMPOTENCY_KEY_REUSED"
  | "IDEMPOTENCY_IN_PROGRESS"
  | "ORDER_NOT_FOUND"
  | "ORDER_DELIVERY_INVARIANT_VIOLATION"
  | "DELIVERY_INCONSISTENT_WITH_PICKUP"
  | "DELIVERY_REQUIRED"
  | "DELIVERY_ZONE_UNAVAILABLE"
  | "PRODUCT_UNAVAILABLE"
  | "OPTION_INVALID"
  | "TRACKING_INVALID"
  | "INVALID_TRANSITION"
  | "PAYMENT_TERMINAL_ALREADY_RECORDED"
  | "PAYMENT_ORIGIN_INVALID"
  | "PAYMENT_IMMUTABLE"
  | "REFUND_EXCEEDS_REMAINING"
  | "OVERPAYMENT_REJECTED"
  | "INTERNAL_SERVER_ERROR"
  | "SERVICE_UNAVAILABLE";

export interface ErrorDetails {
  [key: string]: unknown;
}

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly statusCode: number,
    public readonly details?: ErrorDetails,
  ) {
    super(message);
    this.name = "AppError";
  }
}
