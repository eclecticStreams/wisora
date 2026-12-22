"use client";
import { useEffect } from "react";
import { Button } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Hook point: send to an error-monitoring service (for example Sentry) here once one is chosen.
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-muted">Your saved records are safe. Try again, and if it keeps happening, reload the page.</p>
      <div><Button onClick={reset}>Try again</Button></div>
    </main>
  );
}
