/** Rule-based observations from recorded figures only. No AI, and nothing is inferred from missing records. */
export function insights(now: Map<string, number>, before: Map<string, number>) {
  const out: { fact: string; suggestion: string }[] = [];
  const v = (k: string) => now.get(k) ?? 0;
  if (v("Events missed") >= 2) out.push({ fact: `${v("Events missed")} events are marked missed.`, suggestion: "Before registering for another, put its time in your calendar." });
  const a = v("Applications accepted"), r = v("Applications rejected");
  if (a + r >= 3 && a / (a + r) < 0.25) out.push({ fact: `${a} of ${a + r} decided applications were accepted.`, suggestion: "Compare the accepted and rejected ones for differences." });
  for (const [k, value] of now) {
    const old = before.get(k);
    if (!old || value === old || !(k === "Creative works completed" || k === "Activities completed" || k.startsWith("Followers"))) continue;
    out.push({ fact: `${k}: ${old} before, ${value} now.`, suggestion: value > old ? "Note what helped, and keep doing it." : "Check whether this is a real drop or unrecorded work." });
  }
  return out;
}
