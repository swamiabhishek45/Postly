"use client";

import { ApiError, type ApiErrorBody } from "./errors";

/** Fetch JSON from our route handlers, turning every failure into an ApiError with a readable message. */
export async function apiFetch<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  let response: Response;
  try {
    response = await fetch(path, {
      ...rest,
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "NETWORK_ERROR", "You appear to be offline. Check your connection and try again.");
  }

  if (response.status === 204) return undefined as T;

  const body = (await response.json().catch(() => null)) as (T & Partial<ApiErrorBody>) | null;
  if (!response.ok) {
    const err = body?.error;
    const apiError = new ApiError(
      response.status,
      err?.code ?? "INTERNAL",
      err?.message ?? `The request failed (${response.status}). Please try again.`,
      err?.details,
    );
    if (apiError.code === "UNAUTHORIZED" && typeof window !== "undefined") {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      // Full navigation so the proxy re-checks the session.
      window.location.href = new URL(`/login?next=${next}`, window.location.origin).toString();
    }
    throw apiError;
  }
  return body as T;
}

export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/** Field errors returned by the server's zod validation, if any. */
export function fieldErrors(error: unknown): Record<string, string[]> | null {
  if (!(error instanceof ApiError) || error.code !== "VALIDATION_FAILED") return null;
  const details = error.details as { fieldErrors?: Record<string, string[]> } | undefined;
  return details?.fieldErrors ?? null;
}
