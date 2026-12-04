import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireApiKey } from "@/lib/auth";
import { badRequest, conflict, errorResponse, internalError } from "@/lib/errors";
import { createLead, DuplicateLeadError, listLeads } from "@/lib/leads";
import { createLeadSchema, listLeadsQuerySchema } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const auth = requireApiKey(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }

  try {
    const input = createLeadSchema.parse(body);
    const lead = await createLead(input);
    return NextResponse.json({ data: lead }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return badRequest("Validation failed.", err.flatten());
    }
    if (err instanceof DuplicateLeadError) {
      return conflict("A lead with this phone number already exists.", {
        existingLeadId: err.existingId,
      });
    }
    console.error("POST /api/leads failed", err);
    return internalError();
  }
}

export async function GET(request: NextRequest) {
  const auth = requireApiKey(request);
  if (!auth.ok) return auth.response;

  try {
    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = listLeadsQuerySchema.parse(params);
    const result = await listLeads(query);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof ZodError) {
      return badRequest("Invalid query parameters.", err.flatten());
    }
    console.error("GET /api/leads failed", err);
    return internalError();
  }
}
