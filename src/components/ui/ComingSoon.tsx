import { Badge, Card } from "@/components/ui";

export function ComingSoon({ title, phase, summary, includes }: { title: string; phase: string; summary: string; includes: string[] }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <Badge>{phase}</Badge>
      </div>
      <Card>
        <p>{summary}</p>
        <p className="mt-3 text-sm font-medium">Planned for this module</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">{includes.map((i) => <li key={i}>{i}</li>)}</ul>
        <p className="mt-4 text-sm text-muted">Nothing here is working yet, and Wisora shows no sample data in its place.</p>
      </Card>
    </div>
  );
}
