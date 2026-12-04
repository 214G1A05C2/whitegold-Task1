import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireApiKey } from "@/lib/auth";
import { badRequest, internalError, notFound, unprocessable } from "@/lib/errors";
import { getLeadById, InvalidTransitionError, NotFoundError, patchLead } from "@/lib/leads";
import { NotesLimitError } from "@/lib/notes";
import { ALLOWED_STATUS_TRANSITIONS, leadIdSchema, patchLeadSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

async function parseId(context: RouteContext) {
  const { id } = await context.params;
  return leadIdSchema.parse(id);
}

export async function GET(request: NextRequest, context: RouteContext) {
  const auth = requireApiKey(request);
  if (!auth.ok) return auth.response;

  try {
    const id = await parseId(context);
    const lead = await getLeadById(id);
    return NextResponse.json({ data: lead }, { status: 200 });
  } catch (err) {
    if (err instanceof ZodError) {
      return badRequest("Invalid lead id.", err.flatten());
    }
    if (err instanceof NotFoundError) return notFound();
    console.error("GET /api/leads/:id failed", err);
    return internalError();
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = requireApiKey(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }

  try {
    const id = await parseId(context);
    const input = patchLeadSchema.parse(body);
    const lead = await patchLead(id, input);
    return NextResponse.json({ data: lead }, { status: 200 });
  } catch (err) {
    if (err instanceof ZodError) {
      return badRequest("Validation failed.", err.flatten());
    }
    if (err instanceof NotFoundError) return notFound();
    if (err instanceof InvalidTransitionError) {
      return unprocessable(err.message, {
        from: err.from,
        to: err.to,
        allowed: ALLOWED_STATUS_TRANSITIONS[err.from],
      });
    }
    if (err instanceof NotesLimitError) {
      return unprocessable(err.message, { limit: err.limit });
    }
    console.error("PATCH /api/leads/:id failed", err);
    return internalError();
  }
}
