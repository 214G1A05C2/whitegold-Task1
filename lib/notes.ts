/**
 * Notes are append-only. Each entry is timestamped so agents can see the
 * history of a lead instead of only the latest comment.
 *
 * A single note is capped at 5,000 characters by the request schema. The
 * stored notes field as a whole is capped here so a lead that has been worked
 * for months cannot grow without bound or hit the database check constraint
 * with an opaque 500 error.
 */
export const MAX_NOTES_LENGTH = 20_000;

export class NotesLimitError extends Error {
  constructor(public limit: number) {
    super(`Notes for this lead have reached the ${limit} character limit.`);
    this.name = "NotesLimitError";
  }
}

export function appendNote(existing: string | null, note: string): string {
  const stamp = new Date().toISOString();
  const entry = `[${stamp}] ${note.trim()}`;
  const next = existing && existing.trim() ? `${existing.trim()}\n${entry}` : entry;

  if (next.length > MAX_NOTES_LENGTH) {
    throw new NotesLimitError(MAX_NOTES_LENGTH);
  }

  return next;
}
