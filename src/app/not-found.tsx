import Link from "next/link";
export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-muted">That page doesn't exist or has moved.</p>
      <div><Link href="/" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-semibold text-on-primary">Go to Wisora</Link></div>
    </main>
  );
}
