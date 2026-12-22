/** Rule-based category suggestions from the description. They are SUGGESTIONS: the user reviews and can change every one. */
const OUT: [string, RegExp][] = [
  ["subscriptions", /(netflix|spotify|showmax|youtube|apple\.com|google (play|one)|prime video|icloud|subscription|canva|chatgpt|openai)/i],
  ["utilities", /(electric|phcn|ikedc|ekedc|disco|prepaid|dstv|gotv|startimes|airtime|mtn|glo\b|airtel|9mobile|data (bundle|plan)|internet|water (bill|rate)|spectranet|smile)/i],
  ["transport", /(uber|bolt|indriver|fuel|petrol|diesel|filling station|total energies|oando|mobil|taxi|brt|bus fare|toll|lagos ferry)/i],
  ["food", /(restaurant|kfc|chicken republic|dominos|pizza|shoprite|supermarket|spar\b|eatery|bukka|mr bigg|food|grocer|bakery|cafe|suya|chowdeck|glovo|jumia food)/i],
  ["rent", /\brent\b|landlord|lease/i],
  ["education", /(school|tuition|university|course|udemy|coursera|exam|waec|jamb|books?)/i],
  ["health", /(pharmacy|hospital|clinic|drug|medic|dental|lab test|hmo|health)/i],
  ["shopping", /(jumia|konga|aliexpress|amazon|temu|shein|store|mall|boutique|fashion)/i],
  ["entertainment", /(cinema|movie|film house|game|gaming|club|lounge|concert|event ticket|betting|bet9ja|sportybet)/i],
];
const IN: [string, RegExp][] = [
  ["salary", /(salary|payroll|wages?)/i], ["interest", /interest/i], ["freelance", /(invoice|freelance|client payment|project fee)/i],
  ["gift", /(gift|birthday|present)/i], ["allowance", /(allowance|upkeep|stipend)/i],
];
export function suggestCategory(description: string, direction: "in" | "out"): string | undefined {
  for (const [id, re] of direction === "in" ? IN : OUT) if (re.test(description)) return id;
  return undefined;
}
/** Groups look-alike descriptions: lowercases and removes reference numbers and dates. */
export function normalizeDescription(d: string): string {
  return d.toLowerCase().replace(/\b\d{2,4}[-/.]\d{1,2}[-/.]\d{1,4}\b/g, " ").replace(/[0-9]{3,}/g, " ").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
}
