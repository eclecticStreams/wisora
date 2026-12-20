import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** WCAG 2.x contrast of the design tokens in globals.css, for both themes. Body text needs 4.5:1. */
const css = readFileSync("src/app/globals.css", "utf8");
const block = (selector: string) => {
  const start = css.indexOf(selector + " {");
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1]!, m[2]!]));
};
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
export const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

const PAIRS: [string, string][] = [
  ["text", "bg"], ["text", "surface"], ["text", "surface-2"], ["text-muted", "bg"], ["text-muted", "surface"], ["text-muted", "surface-2"],
  ["primary", "bg"], ["primary", "surface"], ["primary", "surface-2"], ["primary-contrast", "primary"], ["primary-contrast", "primary-hover"],
  ["success", "surface"], ["warning", "surface"], ["danger", "surface"], ["danger", "bg"], ["focus", "bg"], ["focus", "surface"],
];
describe.each([["light", ":root"], ["dark", ':root[data-theme="dark"]']])("%s theme contrast", (_n, sel) => {
  const t = block(sel);
  it.each(PAIRS)("%s on %s is at least 4.5:1", (fg, bg) => {
    expect(t[fg], `${fg} defined`).toBeTruthy();
    expect(ratio(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(4.5);
  });
});
it("danger buttons (on-primary text on danger) are readable in both themes", () => {
  for (const sel of [":root", ':root[data-theme="dark"]']) { const t = block(sel); expect(ratio(t["primary-contrast"]!, t["danger"]!)).toBeGreaterThanOrEqual(4.5); }
});
