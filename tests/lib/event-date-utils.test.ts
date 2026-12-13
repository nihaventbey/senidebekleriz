import { describe, it, expect } from "vitest";
import { isEventExpired } from "@/lib/events/date-utils";

describe("isEventExpired (client-safe date utils)", () => {
  it("returns false for future events and true for past events using endsAt", () => {
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
    const yesterday = new Date(Date.now() - 86_400_000).toISOString();

    expect(isEventExpired({ startsAt: yesterday, endsAt: tomorrow })).toBe(false);
    expect(isEventExpired({ startsAt: yesterday, endsAt: yesterday })).toBe(true);
  });

  it("keeps exhibitions active for 45 days after startsAt when endsAt is null", () => {
    const twentyDaysAgo = new Date(Date.now() - 20 * 86_400_000).toISOString();
    const sixtyDaysAgo = new Date(Date.now() - 60 * 86_400_000).toISOString();

    expect(
      isEventExpired({
        startsAt: twentyDaysAgo,
        endsAt: null,
        eventType: "sergi",
      })
    ).toBe(false);

    expect(
      isEventExpired({
        startsAt: sixtyDaysAgo,
        endsAt: null,
        eventType: "muze_sergi",
      })
    ).toBe(true);
  });

  it("returns false when both startsAt and endsAt are null", () => {
    expect(isEventExpired({ startsAt: null, endsAt: null })).toBe(false);
  });
});
