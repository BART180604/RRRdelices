export type ErrorCode =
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
