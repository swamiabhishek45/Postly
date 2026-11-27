/**
 * Shared error shape for route handlers and the client fetch helper.
 * Every API error response is: { error: { code, message } }.
 */

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "VALIDATION_FAILED"
  | "UNAUTHORIZED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "NOT_CONFIGURED"
  | "AI_ERROR"
  | "AI_AUTH"
  | "AI_RATE_LIMITED"
  | "AI_INVALID_OUTPUT"
  | "DATABASE_ERROR"
  | "LINKEDIN_NOT_CONNECTED"
  | "LINKEDIN_TOKEN_EXPIRED"
  | "LINKEDIN_PERMISSION"
  | "LINKEDIN_DUPLICATE"
  | "LINKEDIN_RATE_LIMITED"
  | "LINKEDIN_ERROR"
  | "PAYMENT_REQUIRED"
  | "PAYMENT_FAILED"
  | "NETWORK_ERROR"
  | "INTERNAL";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiErrorBody {
  error: { code: ApiErrorCode; message: string; details?: unknown };
}
