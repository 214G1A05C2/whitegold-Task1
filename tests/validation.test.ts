import { describe, expect, it } from "vitest";
import { createLeadSchema, listLeadsQuerySchema, patchLeadSchema } from "@/lib/validation";

describe("createLeadSchema", () => {
  it("accepts a valid lead and normalizes phone/email", () => {
    const parsed = createLeadSchema.parse({
      name: "  Jane Doe  ",
      phone: "(647) 555-0199",
      email: "  JANE@Example.com ",
      source: "instagram",
      budget: 850000,
      looking_for: " 3-bed detached in Brampton ",
      notes: "  Asked about schools  ",
    });

    expect(parsed.phone).toBe("+16475550199");
    expect(parsed.email).toBe("jane@example.com");
    expect(parsed.name).toBe("Jane Doe");
    expect(parsed.looking_for).toBe("3-bed detached in Brampton");
  });

  it("rejects missing required fields", () => {
    const result = createLeadSchema.safeParse({ email: "a@b.com" });
    expect(result.success).toBe(false);
  });

  it("rejects invalid email, source, and phone", () => {
    const result = createLeadSchema.safeParse({
      name: "Jane",
      phone: "123",
      email: "not-an-email",
      source: "tiktok",
    });
    expect(result.success).toBe(false);
  });

  it("treats blank optional fields as null and accepts numeric budget strings", () => {
    const parsed = createLeadSchema.parse({
      name: "Jane",
      phone: "4165550123",
      email: "   ",
      source: "website",
      budget: "850000",
      looking_for: "   ",
      notes: "",
    });

    expect(parsed.email).toBeNull();
    expect(parsed.budget).toBe(850000);
    expect(parsed.looking_for).toBeNull();
    expect(parsed.notes).toBeNull();
  });

  it("rejects a non-numeric budget string", () => {
    const result = createLeadSchema.safeParse({
      name: "Jane",
      phone: "4165550123",
      source: "website",
      budget: "not-a-number",
    });
    expect(result.success).toBe(false);
  });
});

describe("patchLeadSchema", () => {
  it("requires at least one field", () => {
    const result = patchLeadSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it("accepts status or note", () => {
    expect(patchLeadSchema.parse({ status: "contacted" }).status).toBe("contacted");
    expect(patchLeadSchema.parse({ note: "Left voicemail" }).note).toBe("Left voicemail");
  });
});

describe("listLeadsQuerySchema", () => {
  it("applies defaults and coerces pagination", () => {
    const parsed = listLeadsQuerySchema.parse({ page: "2", limit: "10" });
    expect(parsed.page).toBe(2);
    expect(parsed.limit).toBe(10);
  });

  it("rejects invalid status filter", () => {
    const result = listLeadsQuerySchema.safeParse({ status: "pending" });
    expect(result.success).toBe(false);
  });

  it("caps limit at 100", () => {
    const result = listLeadsQuerySchema.safeParse({ limit: "101" });
    expect(result.success).toBe(false);
  });
});
