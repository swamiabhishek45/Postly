import "server-only";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, type ApiErrorBody } from "./errors";

export function jsonError(error: ApiError) {
  const body: ApiErrorBody = {
    error: { code: error.code, message: error.message, details: error.details },
  };
  return NextResponse.json(body, { status: error.status });
}

/**
 * Wrap a route handler so thrown ApiErrors become typed JSON responses and
 * anything unexpected becomes a generic 500 (details are logged, not leaked).
 */
export function handler<Args extends unknown[]>(
  fn: (...args: Args) => Promise<Response>,
): (...args: Args) => Promise<Response> {
  return async (...args: Args) => {
    try {
      return await fn(...args);
    } catch (error) {
      // Let Next.js handle its own control-flow errors (prerender bailouts, redirects).
      unstable_rethrow(error);
      if (error instanceof ApiError) return jsonError(error);
      console.error("[api] unexpected error", error);
      return jsonError(new ApiError(500, "INTERNAL", "Something went wrong on our side. Please try again."));
    }
  };
}

export async function parseBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ApiError(400, "BAD_REQUEST", "Request body must be valid JSON.");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ApiError(422, "VALIDATION_FAILED", "Some fields need attention.", z.flattenError(result.error));
  }
  return result.data;
}

export function clientKey(request: Request, userId?: string | null) {
  if (userId) return `user:${userId}`;
  const forwarded = request.headers.get("x-forwarded-for");
  return `ip:${forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local"}`;
}
