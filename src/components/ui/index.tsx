import type { ComponentProps, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

export function Button({ variant = "primary", className, ...p }: ComponentProps<"button"> & { variant?: "primary" | "secondary" | "ghost" }) {
  const styles = {
    primary: "bg-primary text-on-primary hover:bg-primary-hover",
    secondary: "border border-border bg-surface text-text hover:bg-surface-2",
    ghost: "text-muted hover:bg-surface-2 hover:text-text",
  }[variant];
  return <button {...p} className={cx("inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60", styles, className)} />;
}

export function Field({ label, hint, error, id, children }: { label: string; hint?: string; error?: string | null; id: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>}
      {error && <p id={`${id}-err`} role="alert" className="text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

const inputCls = "min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-base text-text placeholder:text-muted";
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(inputCls, p.className)} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(inputCls, p.className)} />;

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("rounded-card border border-border bg-surface p-5 shadow-card", className)}>{children}</section>;
}

export function Badge({ children }: { children: ReactNode }) {
  return <span className="inline-flex rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-muted">{children}</span>;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "success"; children: ReactNode }) {
  const t = { info: "border-border bg-surface-2", error: "border-danger", success: "border-success" }[tone];
  return <div role={tone === "error" ? "alert" : "status"} className={cx("rounded-xl border p-3 text-sm", t)}>{children}</div>;
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-[40dvh] items-center justify-center text-sm text-muted">
      <span className="mr-3 inline-block size-4 animate-spin rounded-full border-2 border-border border-t-primary" aria-hidden />
      {label}…
    </div>
  );
}

export function EmptyState({ title, body, status }: { title: string; body: string; status?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border p-5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold">{title}</p>
        {status && <Badge>{status}</Badge>}
      </div>
      <p className="mt-1 text-sm text-muted">{body}</p>
    </div>
  );
}
