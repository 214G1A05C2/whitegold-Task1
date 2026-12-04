import { NextRequest } from "next/server";
import { unauthorized } from "./errors";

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
  if (!provided || provided !== configured) {
    return {
      ok: false as const,
      response: unauthorized("Missing or invalid API key. Include a valid x-api-key header."),
    };
  }

  return { ok: true as const };
}
