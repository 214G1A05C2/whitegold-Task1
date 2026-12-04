import { z } from "zod";
import { MAX_NOTES_LENGTH } from "./notes";
import { LEAD_SOURCES, LEAD_STATUSES, type LeadSource, type LeadStatus } from "./types";
import { normalizeCanadianPhone } from "./phone";

export const leadSourceSchema = z.enum(LEAD_SOURCES);
export const leadStatusSchema = z.enum(LEAD_STATUSES);

const nameSchema = z
  .string()
  .trim()
  .min(1, "name is required")
  .max(120, "name must be 120 characters or fewer");

const phoneSchema = z
  .string()
  .trim()
  .min(1, "phone is required")
  .transform((value, ctx) => {
    const normalized = normalizeCanadianPhone(value);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "phone must be a valid Canadian number (10 digits, optional +1), e.g. (416) 555-0123",
      });
      return z.NEVER;
    }
    return normalized;
  });

// Optional fields often arrive as empty strings from forms. Treat blank,
// missing and null values the same way instead of rejecting an empty input.
const emptyToNull = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? null : value;

const emailSchema = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .toLowerCase()
    .email("email must be a valid email address")
    .max(254, "email must be 254 characters or fewer")
    .optional()
    .nullable(),
);

const budgetSchema = z
  .preprocess((value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    if (trimmed === "") return null;
    // Form submissions commonly send numbers as strings; accept them when
    // they are actually numeric and let Zod reject anything else.
    const parsed = Number(trimmed);
    return Number.isNaN(parsed) ? value : parsed;
  }, z
    .number()
    .finite("budget must be a finite number")
    .nonnegative("budget must be zero or greater")
    .max(1_000_000_000, "budget is unreasonably large")
    .optional()
    .nullable())
  .transform((v) => (v === undefined ? null : v));

const lookingForSchema = z
  .string()
  .trim()
  .max(500, "looking_for must be 500 characters or fewer")
  .optional()
  .nullable()
  .transform((v) => {
    if (v === undefined || v === null) return null;
    const t = v.trim();
    return t === "" ? null : t;
  });

const notesSchema = z
  .string()
  .trim()
  .max(MAX_NOTES_LENGTH, `notes must be ${MAX_NOTES_LENGTH} characters or fewer`)
  .optional()
  .nullable()
  .transform((v) => {
    if (v === undefined || v === null) return null;
    const t = v.trim();
    return t === "" ? null : t;
  });

export const createLeadSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
  email: emailSchema,
  source: leadSourceSchema,
  budget: budgetSchema,
  looking_for: lookingForSchema,
  notes: notesSchema,
});

export type CreateLeadInput = z.infer<typeof createLeadSchema>;

export const patchLeadSchema = z
  .object({
    status: leadStatusSchema.optional(),
    note: z
      .string()
      .trim()
      .min(1, "note cannot be empty")
      .max(5000, "note must be 5000 characters or fewer")
      .optional(),
  })
  .refine((v) => v.status !== undefined || v.note !== undefined, {
    message: "At least one of status or note must be provided",
  });

export type PatchLeadInput = z.infer<typeof patchLeadSchema>;

export const listLeadsQuerySchema = z.object({
  status: leadStatusSchema.optional(),
  source: leadSourceSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListLeadsQuery = z.infer<typeof listLeadsQuerySchema>;

export const leadIdSchema = z.string().uuid("id must be a valid UUID");

export const ALLOWED_STATUS_TRANSITIONS: Record<LeadStatus, LeadStatus[]> = {
  new: ["contacted", "qualified", "closed_lost"],
  contacted: ["qualified", "closed_won", "closed_lost"],
  qualified: ["contacted", "closed_won", "closed_lost"],
  closed_won: [],
  closed_lost: ["contacted"], // allow reopening a lost lead
};

export function canTransition(from: LeadStatus, to: LeadStatus): boolean {
  if (from === to) return true;
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}
