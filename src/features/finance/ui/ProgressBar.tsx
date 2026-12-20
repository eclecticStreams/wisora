export function ProgressBar({ percent, tone, label }: { percent: number; tone: "ok" | "warning" | "over"; label: string }) {
  const color = { ok: "bg-primary", warning: "bg-warning", over: "bg-danger" }[tone];
  const text = { ok: "", warning: "Nearing limit", over: "Over budget" }[tone];
  return (
    <div className="mt-1.5">
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, percent)} className="h-2 rounded-full bg-surface-2">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${Math.min(100, Math.max(percent > 0 ? 2 : 0, percent))}%` }} />
      </div>
      {text && <p className="mt-1 text-xs font-semibold">{text}</p>}
    </div>
  );
}
