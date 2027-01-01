import Link from "next/link";

export const metadata = { title: "Delete your account" };

export default function DeleteAccountPage() {
  return (
    <main id="main" className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-3xl font-bold">Delete your Wisora account</h1>
      <ol className="list-decimal space-y-2 pl-5">
        <li>Sign in to Wisora in the app or on this website.</li>
        <li>Open Settings. Export your data first if you want a copy.</li>
        <li>Choose the option to delete your account, then confirm.</li>
      </ol>
      <p>Deletion is permanent.</p>
      <Link href="/home" className="font-semibold text-primary">Go to Wisora</Link>
    </main>
  );
}
