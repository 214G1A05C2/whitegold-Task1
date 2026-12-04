import { describe, expect, it } from "vitest";
import { appendNote, MAX_NOTES_LENGTH, NotesLimitError } from "@/lib/notes";

describe("appendNote", () => {
  it("creates the first timestamped entry", () => {
    const result = appendNote(null, "  Left a voicemail  ");
    expect(result).toMatch(/^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] Left a voicemail$/);
  });

  it("appends to existing notes without losing history", () => {
    const existing = "[2026-12-01T12:00:00.000Z] Called once";
    const result = appendNote(existing, "Called again");
    expect(result.startsWith(existing)).toBe(true);
    expect(result.split("\n")).toHaveLength(2);
    expect(result).toMatch(/Called again$/);
  });

  it("treats whitespace-only existing notes as empty", () => {
    const result = appendNote("   ", "First real note");
    expect(result.split("\n")).toHaveLength(1);
  });

  it("rejects a note that would exceed the stored-notes limit", () => {
    const existing = "x".repeat(MAX_NOTES_LENGTH - 10);
    expect(() => appendNote(existing, "this will not fit")).toThrow(NotesLimitError);
  });
});
