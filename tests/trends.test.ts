import { describe, expect, it } from "vitest";
import { followerTrends } from "@/features/activities/trends";
import type { Activity } from "@/features/activities/types";

const snap = (date: string, followers: number) => ({ category: "Social media", status: "completed", date, createdAt: 0, details: { account: "IG", followers } }) as unknown as Activity;

describe("followerTrends", () => {
  it("compares recorded snapshots and skips missing months", () => {
    const [t] = followerTrends([snap("2027-01-01", 150), snap("2026-10-05", 100), snap("2026-10-30", 120)]);
    expect(t).toMatchObject({ previous: { month: "2026-10", value: 120 }, monthly: 25, yearly: 25 });
  });
});
