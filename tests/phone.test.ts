import { describe, expect, it } from "vitest";
import { normalizeCanadianPhone } from "@/lib/phone";

describe("normalizeCanadianPhone", () => {
  it("accepts common Canadian formats", () => {
    expect(normalizeCanadianPhone("(416) 555-0123")).toBe("+14165550123");
    expect(normalizeCanadianPhone("416-555-0123")).toBe("+14165550123");
    expect(normalizeCanadianPhone("4165550123")).toBe("+14165550123");
    expect(normalizeCanadianPhone("+1 416 555 0123")).toBe("+14165550123");
    expect(normalizeCanadianPhone("1-416-555-0123")).toBe("+14165550123");
  });

  it("rejects invalid numbers", () => {
    expect(normalizeCanadianPhone("555-0123")).toBeNull();
    expect(normalizeCanadianPhone("1234567890")).toBeNull(); // NANP N must be 2-9
    expect(normalizeCanadianPhone("+44 20 7946 0958")).toBeNull();
    expect(normalizeCanadianPhone("41655501234")).toBeNull();
    expect(normalizeCanadianPhone("abc")).toBeNull();
  });
});
