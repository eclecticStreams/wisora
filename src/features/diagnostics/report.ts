export type CheckStatus = "pass" | "fail" | "skip";
export interface CheckResult { id: string; label: string; status: CheckStatus; detail: string }

/** Plain-text report with no personal data (no email, no user id), safe to paste into a support chat. */
export function formatReport(results: CheckResult[], meta: { when: string; env: string; agent: string; online: boolean }): string {
  const c = (s: CheckStatus) => results.filter((r) => r.status === s).length;
  return [
    `Wisora self-test · ${meta.when} · ${meta.env} build · ${meta.online ? "online" : "offline"}`,
    `Browser: ${meta.agent}`,
    `Result: ${c("pass")} passed, ${c("fail")} failed, ${c("skip")} skipped`,
    "",
    ...results.map((r) => `${r.status.toUpperCase().padEnd(4)}  ${r.label}\n      ${r.detail}`),
  ].join("\n");
}
export const hasFailures = (results: CheckResult[]) => results.some((r) => r.status === "fail");
