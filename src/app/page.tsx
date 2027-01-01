import { InstallPrompt } from "@/features/pwa/InstallPrompt";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { SITE } from "@/config/site";

const PILLARS = [
  { t: "Money, kept by hand", d: "Record your own balances, income, spending and savings. Wisora never connects to a bank or wallet and never asks for BVN, NIN or card details." },
  { t: "Habits that recover", d: "Schedules and streaks that support you after a missed day instead of scolding you." },
  { t: "Goals with real progress", d: "Milestones and linked habits, with recorded progress kept separate from estimates." },
];

export default function Landing() {
  return (
    <div className="mx-auto max-w-5xl px-4">
      <header className="flex items-center justify-between py-5">
        <Logo />
        <nav className="flex items-center gap-2 text-sm font-semibold" aria-label="Account">
          <Link href="/login" className="rounded-xl px-3 py-2.5 hover:bg-surface-2">Log in</Link>
          <Link href="/register" className="rounded-xl bg-primary px-4 py-2.5 text-on-primary hover:bg-primary-hover">Get started</Link>
        </nav>
      </header>
      <main id="main">
      <InstallPrompt />
        <section className="py-14 md:py-24">
          <p className="text-sm font-semibold text-primary">Personal operating system</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight tracking-tight md:text-6xl">{SITE.tagline}</h1>
          <p className="mt-5 max-w-2xl text-lg text-muted">Wisora brings your money, habits and goals into one calm place, built for people who want to understand their situation and take the next useful step.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className="inline-flex min-h-12 items-center rounded-xl bg-primary px-6 font-semibold text-on-primary hover:bg-primary-hover">Create your account</Link>
            <Link href="/login" className="inline-flex min-h-12 items-center rounded-xl border border-border px-6 font-semibold hover:bg-surface-2">Log in</Link>
          </div>
        </section>
        <section aria-labelledby="what" className="grid gap-4 pb-14 md:grid-cols-3">
          <h2 id="what" className="sr-only">What Wisora does</h2>
          {PILLARS.map((p) => (
            <div key={p.t} className="rounded-card border border-border bg-surface p-5">
              <h3 className="font-semibold">{p.t}</h3>
              <p className="mt-2 text-sm text-muted">{p.d}</p>
            </div>
          ))}
        </section>
        <section className="mb-14 rounded-card border border-border bg-surface-2 p-5 text-sm">
          <h2 className="font-semibold">Where Wisora is today</h2>
          <p className="mt-1 text-muted">Wisora is in early development. Money tracking, habits, goals, analytics and offline use are built and being tested. Accountability, AI features and push reminders are not available yet, and we will only list a feature as available once it works.</p>
        </section>
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-6 text-xs text-muted"><span>© {new Date().getFullYear()} Wisora. Balances in Wisora are records you maintain yourself.</span><nav aria-label="Legal" className="flex gap-4"><Link className="underline" href="/privacy">Privacy</Link><Link className="underline" href="/terms">Terms</Link></nav></footer>
    </div>
  );
}
