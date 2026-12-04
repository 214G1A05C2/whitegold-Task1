import { NextResponse } from "next/server";

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): NextResponse<ApiErrorBody> {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details === undefined ? {} : { details }),
      },
    },
    { status },
  );
}

export function unauthorized(message = "Missing or invalid API key.") {
  return errorResponse(401, "UNAUTHORIZED", message);
}

export function notFound(message = "Lead not found.") {
  return errorResponse(404, "NOT_FOUND", message);
}

export function badRequest(message: string, details?: unknown) {
  return errorResponse(400, "BAD_REQUEST", message, details);
}

export function conflict(message: string, details?: unknown) {
  return errorResponse(409, "CONFLICT", message, details);
}

export function unprocessable(message: string, details?: unknown) {
  return errorResponse(422, "UNPROCESSABLE_ENTITY", message, details);
}

export function internalError(message = "An unexpected error occurred.") {
  return errorResponse(500, "INTERNAL_SERVER_ERROR", message);
}
