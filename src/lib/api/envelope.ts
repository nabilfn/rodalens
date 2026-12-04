import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { UnauthorizedError } from "@/lib/supabase/server";

/**
 * Typed API envelope per INTEGRATION_CONTRACT:
 * success { "data": ... } | failure { "error": { code, message, requestId, fields } }.
 * Raw provider/SQL errors never cross this boundary.
 */

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "UNPROCESSABLE"
  | "RATE_LIMITED"
  | "NOT_IMPLEMENTED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  UNPROCESSABLE: 422,
  RATE_LIMITED: 429,
  NOT_IMPLEMENTED: 501,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function notImplemented(what: string) {
  return new ApiError(
    "NOT_IMPLEMENTED",
    `${what} is not implemented yet. This endpoint is an explicit stub, not a success.`,
  );
}

function newRequestId() {
  return globalThis.crypto.randomUUID();
}

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status, headers: { "Cache-Control": "no-store" } });
}

export function apiFailure(error: unknown, requestId = newRequestId()) {
  if (error instanceof ApiError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          requestId,
          fields: error.fields ?? {},
        },
      },
      { status: STATUS_BY_CODE[error.code], headers: { "Cache-Control": "no-store" } },
    );
  }
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) {
      fields[issue.path.join(".") || "body"] = issue.message;
    }
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Request input failed validation.",
          requestId,
          fields,
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (error instanceof UnauthorizedError) {
    return apiFailure(new ApiError("UNAUTHORIZED", error.message), requestId);
  }

  // Unknown error: log server-side only, never leak internals to client.
  console.error(`[${requestId}] Unhandled API error:`, error);
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
        requestId,
        fields: {},
      },
    },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

/** Wrap a route handler so all thrown errors map to the typed envelope. */
export function withApiErrors<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>,
) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      return apiFailure(error);
    }
  };
}
