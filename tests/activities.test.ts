import { describe, expect, it } from "vitest";
import { activityStats } from "@/features/activities/stats";
import type { Activity } from "@/features/activities/types";

const a = (status: Activity["status"], durationMin: number | null = null) => ({ status, durationMin }) as Activity;

describe("activityStats", () => {
  it("never counts planned items as attended or missed", () => {
    const s = activityStats([a("completed", 60), a("missed", 30), a("planned"), a("cancelled")]);
    expect(s).toMatchObject({ total: 4, completed: 1, missed: 1, planned: 1, completionRate: 50, minutes: 60 });
  });
  it("has no rate without outcomes", () => expect(activityStats([a("planned")]).completionRate).toBeNull());
});
