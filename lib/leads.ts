import { getSupabaseAdmin } from "./supabase";
import type { Lead, LeadListResult, LeadStatus } from "./types";
import type { CreateLeadInput, ListLeadsQuery, PatchLeadInput } from "./validation";
import { canTransition } from "./validation";

export class DuplicateLeadError extends Error {
  constructor(public existingId: string) {
    super("A lead with this phone number already exists.");
    this.name = "DuplicateLeadError";
  }
}

export class InvalidTransitionError extends Error {
  constructor(
    public from: LeadStatus,
    public to: LeadStatus,
  ) {
    super(`Cannot change status from '${from}' to '${to}'.`);
    this.name = "InvalidTransitionError";
  }
}

export class NotFoundError extends Error {
  constructor() {
    super("Lead not found.");
    this.name = "NotFoundError";
  }
}

function nowIso() {
  return new Date().toISOString();
}

function appendNote(existing: string | null, note: string): string {
  const stamp = nowIso();
  const entry = `[${stamp}] ${note.trim()}`;
  if (!existing || !existing.trim()) return entry;
  return `${existing.trim()}\n${entry}`;
}

export async function createLead(input: CreateLeadInput): Promise<Lead> {
  const supabase = getSupabaseAdmin();

  // Duplicate detection: same normalized phone number. A person calling from
  // a different source is still the same lead; we reject with 409 and point
  // the caller at the existing record.
  const { data: existing, error: existingError } = await supabase
    .from("leads")
    .select("id")
    .eq("phone", input.phone)
    .maybeSingle<{ id: string }>();

  if (existingError) throw existingError;
  if (existing) throw new DuplicateLeadError(existing.id);

  const row = {
    name: input.name,
    phone: input.phone,
    email: input.email ?? null,
    source: input.source,
    budget: input.budget ?? null,
    looking_for: input.looking_for ?? null,
    status: "new" as LeadStatus,
    notes: input.notes ?? null,
  };

  const { data, error } = await supabase
    .from("leads")
    .insert(row)
    .select("*")
    .single<Lead>();

  if (error) {
    // Race-safe duplicate handling for the unique phone index.
    if ((error as { code?: string }).code === "23505") {
      const { data: dup } = await supabase
        .from("leads")
        .select("id")
        .eq("phone", input.phone)
        .maybeSingle<{ id: string }>();
      if (dup) throw new DuplicateLeadError(dup.id);
    }
    throw error;
  }

  return data;
}

export async function listLeads(query: ListLeadsQuery): Promise<LeadListResult> {
  const supabase = getSupabaseAdmin();
  const { page, limit, status, source } = query;
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  let q = supabase.from("leads").select("*", { count: "exact" });

  if (status) q = q.eq("status", status);
  if (source) q = q.eq("source", source);

  q = q.order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to);

  const { data, error, count } = await q;
  if (error) throw error;

  const total = count ?? 0;
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    data: (data ?? []) as Lead[],
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1 && totalPages > 0,
    },
  };
}

export async function getLeadById(id: string): Promise<Lead> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("leads")
    .select("*")
    .eq("id", id)
    .maybeSingle<Lead>();

  if (error) throw error;
  if (!data) throw new NotFoundError();
  return data;
}

export async function patchLead(id: string, input: PatchLeadInput): Promise<Lead> {
  const supabase = getSupabaseAdmin();
  const existing = await getLeadById(id);

  if (input.status !== undefined && !canTransition(existing.status, input.status)) {
    throw new InvalidTransitionError(existing.status, input.status);
  }

  const updates: Record<string, unknown> = {
    updated_at: nowIso(),
  };

  if (input.status !== undefined) updates.status = input.status;

  if (input.note !== undefined) {
    updates.notes = appendNote(existing.notes, input.note);
  }

  const { data, error } = await supabase
    .from("leads")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<Lead>();

  if (error) throw error;
  return data;
}
