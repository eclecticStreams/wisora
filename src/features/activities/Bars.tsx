export function Bars({ title, data }: { title: string; data: { label: string; value: number; text?: string }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure className="space-y-2"><figcaption className="text-sm font-semibold">{title}</figcaption>
      {data.map((d) => <div key={d.label} className="text-xs text-muted"><div className="flex justify-between gap-2"><span>{d.label}</span><span>{d.text ?? d.value}</span></div>
        <div className="h-2 rounded bg-primary [print-color-adjust:exact]" style={{ width: `${(d.value / max) * 100}%` }} /></div>)}
    </figure>
  );
}
