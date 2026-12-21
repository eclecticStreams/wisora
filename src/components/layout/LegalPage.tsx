import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16">
      <header className="py-5"><Link href="/" aria-label="Wisora home"><Logo /></Link></header>
      <main id="main" className="space-y-4 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1 [&_p]:text-sm [&_li]:text-sm">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <div role="note" className="rounded-xl border border-border bg-surface-2 p-3 text-sm"><strong>Draft for legal review.</strong> This text describes how Wisora is built to work. It has not been reviewed by a lawyer and items in [square brackets] must be completed before public launch.</div>
        <p className="text-muted">Last updated: {updated}</p>
        {children}
      </main>
    </div>
  );
}
