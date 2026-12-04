import { describe, expect, it } from "vitest";
import { canTransition } from "@/lib/validation";

describe("status transitions", () => {
  it("allows expected forward transitions", () => {
    expect(canTransition("new", "contacted")).toBe(true);
    expect(canTransition("contacted", "qualified")).toBe(true);
    expect(canTransition("qualified", "closed_won")).toBe(true);
    expect(canTransition("qualified", "closed_lost")).toBe(true);
  });

  it("rejects invalid transitions", () => {
    expect(canTransition("new", "closed_won")).toBe(false);
    expect(canTransition("closed_won", "contacted")).toBe(false);
    expect(canTransition("closed_won", "closed_lost")).toBe(false);
  });

  it("allows reopening closed_lost and same-status no-op", () => {
    expect(canTransition("closed_lost", "contacted")).toBe(true);
    expect(canTransition("contacted", "contacted")).toBe(true);
  });
});
