// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => {}, push: () => {} }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
vi.mock("next/image", () => ({ default: (p: { alt: string; src: string }) => <img alt={p.alt} src={p.src} /> }));

import Landing from "@/app/page";
import Privacy from "@/app/privacy/page";
import Terms from "@/app/terms/page";
import NotFound from "@/app/not-found";
import { Button, EmptyState, Field, Input, Notice, Select } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { AuthForm } from "@/features/auth/AuthForm";
import { AuthProvider } from "@/features/auth/AuthProvider";

afterEach(cleanup);
// jsdom has no layout engine, so colour contrast is covered separately by tests/contrast.test.ts.
async function violations(container: Element) {
  const r = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return r.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`);
}

describe("axe accessibility scan (structure, labels, names, ARIA)", () => {
  it("landing page", async () => { const { container } = render(<Landing />); expect(await violations(container)).toEqual([]); });
  it("privacy and terms", async () => {
    for (const P of [Privacy, Terms]) { const { container } = render(<P />); expect(await violations(container)).toEqual([]); cleanup(); }
  });
  it("404 page", async () => { const { container } = render(<NotFound />); expect(await violations(container)).toEqual([]); });
  it.each(["login", "register", "reset"] as const)("%s form", async (mode) => {
    const { container } = render(<AuthProvider><AuthForm mode={mode} /></AuthProvider>);
    expect(await violations(container)).toEqual([]);
  });
  it("form primitives and states", async () => {
    const { container } = render(<main><h1>Test</h1><Field id="x" label="Name" error="Required"><Input id="x" aria-invalid aria-describedby="x-err" /></Field><Field id="y" label="Type"><Select id="y"><option>A</option></Select></Field><Button>Save</Button><Notice tone="error">Bad</Notice><EmptyState title="None" body="Nothing here" /></main>);
    expect(await violations(container)).toEqual([]);
  });
  it("dialog has a name and is modal", async () => {
    const { baseElement } = render(<Dialog title="Edit thing" onClose={() => {}}><p>Body</p></Dialog>);
    expect(await violations(baseElement)).toEqual([]);
  });
});
