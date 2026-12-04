import { timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { unauthorized } from "./errors";

function keysMatch(provided: string, configured: string): boolean {
  const left = Buffer.from(provided, "utf8");
  const right = Buffer.from(configured, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function requireApiKey(request: NextRequest) {
  const configured = process.env.LEADS_API_KEY?.trim();
  if (!configured) {
    return {
      ok: false as const,
      response: unauthorized(
        "API authentication is not configured on the server. Set LEADS_API_KEY.",
      ),
    };
  }

  const provided = request.headers.get("x-api-key")?.trim();
  if (!provided || !keysMatch(provided, configured)) {
    return {
      ok: false as const,
      response: unauthorized("Missing or invalid API key. Include a valid x-api-key header."),
    };
  }

  return { ok: true as const };
}
