import { describe, expect, it } from "vitest";
import { formatReport, hasFailures, type CheckResult } from "@/features/diagnostics/report";

const r = (id: string, status: CheckResult["status"]): CheckResult => ({ id, label: `Check ${id}`, status, detail: `detail ${id}` });
describe("self-test report", () => {
  const results = [r("a", "pass"), r("b", "fail"), r("c", "skip")];
  it("counts results and lists each check with its detail", () => {
    const text = formatReport(results, { when: "2026-12-15T10:00:00Z", env: "production", agent: "TestBrowser/1", online: true });
    expect(text).toContain("1 passed, 1 failed, 1 skipped");
    expect(text).toContain("FAIL  Check b\n      detail b");
    expect(text).toContain("production build · online");
  });
  it("detects failures but not skips", () => {
    expect(hasFailures(results)).toBe(true);
    expect(hasFailures([r("a", "pass"), r("c", "skip")])).toBe(false);
  });
  it("never includes personal identifiers", () => {
    const text = formatReport(results, { when: "t", env: "development", agent: "x", online: false });
    expect(text).not.toMatch(/@|uid|email/i);
  });
});
