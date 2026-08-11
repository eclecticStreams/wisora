"use client";
export default function ErrorState({ reset }: { reset: () => void }) { return <div className="state-page"><h1>Something went wrong.</h1><p>We couldn’t load this view safely.</p><button className="hero-action" onClick={reset}>Try again</button></div>; }
