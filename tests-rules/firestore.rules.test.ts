/**
 * Firestore security-rules tests. Run with `npm run test:rules` (needs Java 11+ and network access to
 * download the Firestore emulator on first run). NOT executed in the environment that wrote them,
 * so treat the first run as the first verification and fix whichever side (rules or test) is wrong.
 */
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let env: RulesTestEnvironment;
const ok = <T>(p: Promise<T>) => assertSucceeds(p);
const no = <T>(p: Promise<T>) => assertFails(p);
const T = 1_700_000_000_000;

const profile = (o: object = {}) => ({ uid: "alice", email: "a@example.com", fullName: "Alice", currency: "NGN", timezone: "Africa/Lagos", focusAreas: [], onboardingCompleted: false, theme: "system", subscriptionTier: "free", createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...o });
const account = (id: string, o: object = {}) => ({ id, ownerId: "alice", name: id, type: "bank", currency: "NGN", openingBalanceMinor: 0, archived: false, allowNegative: false, createdAt: T, updatedAt: T, ...o });
const tx = (id: string, o: object = {}) => ({ id, ownerId: "alice", type: "expense", amountMinor: 1000, currency: "NGN", accountId: "acc1", occurredAt: T, description: "", notes: "", status: "posted", createdAt: T, updatedAt: T, ...o });
const budget = (id: string, o: object = {}) => ({ id, ownerId: "alice", name: "Food", categoryId: null, amountMinor: 5000, currency: "NGN", period: "monthly", startAt: null, endAt: null, warnPct: 80, archived: false, createdAt: T, updatedAt: T, ...o });
const saving = (id: string, o: object = {}) => ({ id, ownerId: "alice", name: "Laptop", description: "", targetMinor: 100000, currency: "NGN", deadlineAt: null, accountId: "acc1", status: "active", createdAt: T, updatedAt: T, ...o });
const habit = (id: string, o: object = {}) => ({ id, ownerId: "alice", name: "Read", description: "", category: "Learning", target: null, unit: "", startDate: "2026-12-01", endDate: null, schedule: [{ from: "2026-12-01", frequency: "daily", weekdays: [], weeklyTarget: 1 }], pauses: [], status: "active", linkedGoalId: null, createdAt: T, updatedAt: T, ...o });
const log = (habitId: string, date: string, o: object = {}) => ({ id: `${habitId}_${date}`, ownerId: "alice", habitId, date, value: null, note: "", createdAt: T, updatedAt: T, ...o });
const lifeGoal = (id: string, o: object = {}) => ({ id, ownerId: "alice", name: "Read 12", description: "", type: "learning", targetValue: 12, unit: "books", startDate: "2026-01-01", deadline: null, priority: "medium", status: "active", milestones: [], progress: [], linkedSavingsGoalId: null, createdAt: T, updatedAt: T, ...o });

beforeAll(async () => { env = await initializeTestEnvironment({ projectId: "demo-wisora", firestore: { rules: readFileSync("firestore.rules", "utf8") } }); });
afterAll(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users/alice"), profile());
    await setDoc(doc(db, "users/alice/accounts/acc1"), account("acc1"));
    await setDoc(doc(db, "users/alice/accounts/acc2"), account("acc2"));
    await setDoc(doc(db, "users/alice/accounts/usd"), account("usd", { currency: "USD" }));
    await setDoc(doc(db, "users/alice/accounts/old"), account("old", { archived: true }));
    await setDoc(doc(db, "users/alice/habits/h1"), habit("h1"));
    await setDoc(doc(db, "users/alice/transactions/t0"), tx("t0"));
    await setDoc(doc(db, "users/bob"), profile({ uid: "bob", email: "b@example.com" }));
  });
});
const alice = () => env.authenticatedContext("alice").firestore();
const bob = () => env.authenticatedContext("bob").firestore();
const anon = () => env.unauthenticatedContext().firestore();
const A = (path: string) => doc(alice(), `users/alice/${path}`);

describe("isolation and default deny", () => {
  it("signed-out users read and write nothing", async () => {
    await no(getDoc(doc(anon(), "users/alice")));
    await no(getDoc(doc(anon(), "users/alice/transactions/t0")));
    await no(setDoc(doc(anon(), "users/alice/accounts/x"), account("x")));
  });
  it("another user cannot read, write or delete alice's data", async () => {
    await no(getDoc(doc(bob(), "users/alice")));
    await no(getDoc(doc(bob(), "users/alice/transactions/t0")));
    await no(setDoc(doc(bob(), "users/alice/transactions/t9"), tx("t9")));
    await no(deleteDoc(doc(bob(), "users/alice/transactions/t0")));
    await no(setDoc(doc(bob(), "users/bob/transactions/t9"), tx("t9", { ownerId: "bob", accountId: "acc1" }))); // alice's account id means nothing in bob's tree
  });
  it("unknown paths are denied even for the owner", async () => {
    await no(setDoc(A("mystery/x"), { a: 1 }));
    await no(setDoc(doc(alice(), "publicStuff/x"), { a: 1 }));
    await no(getDoc(doc(alice(), "publicStuff/x")));
  });
});

describe("profile", () => {
  it("owner reads; creates once with valid data", async () => {
    await ok(getDoc(doc(alice(), "users/alice")));
    await env.clearFirestore();
    await ok(setDoc(doc(alice(), "users/alice"), profile()));
  });
  it("rejects a profile for another uid, a paid tier, or a pre-completed onboarding", async () => {
    await env.clearFirestore();
    await no(setDoc(doc(bob(), "users/alice"), profile()));
    await no(setDoc(doc(alice(), "users/alice"), profile({ subscriptionTier: "pro" })));
    await no(setDoc(doc(alice(), "users/alice"), profile({ onboardingCompleted: true })));
    await no(setDoc(doc(alice(), "users/alice"), profile({ isAdmin: true })));
  });
  it("owner can update allowed fields but not tier, email or uid", async () => {
    await ok(updateDoc(doc(alice(), "users/alice"), { fullName: "Alice B", currency: "USD", theme: "dark", onboardingCompleted: true, notificationPrefs: { habits: true, budgets: false, goals: true }, updatedAt: serverTimestamp() }));
    await no(updateDoc(doc(alice(), "users/alice"), { subscriptionTier: "pro" }));
    await no(updateDoc(doc(alice(), "users/alice"), { email: "x@example.com" }));
    await no(updateDoc(doc(alice(), "users/alice"), { uid: "bob" }));
    await no(updateDoc(doc(alice(), "users/alice"), { theme: "neon" }));
    await no(updateDoc(doc(alice(), "users/alice"), { fullName: "" }));
    await no(updateDoc(doc(alice(), "users/alice"), { extra: 1 }));
  });
  it("profile cannot be deleted until the deletion flag is set", async () => {
    await no(deleteDoc(doc(alice(), "users/alice")));
    await ok(updateDoc(doc(alice(), "users/alice"), { deleting: true }));
    await ok(deleteDoc(doc(alice(), "users/alice")));
  });
});

describe("accounts", () => {
  it("creates a valid account", async () => { await ok(setDoc(A("accounts/new"), account("new"))); });
  it("rejects bad shape", async () => {
    await no(setDoc(A("accounts/n1"), account("n1", { ownerId: "bob" })));
    await no(setDoc(A("accounts/n2"), account("n2", { id: "other" })));
    await no(setDoc(A("accounts/n3"), account("n3", { type: "crypto" })));
    await no(setDoc(A("accounts/n4"), account("n4", { currency: "NAIRA" })));
    await no(setDoc(A("accounts/n5"), account("n5", { openingBalanceMinor: 10.5 })));
    await no(setDoc(A("accounts/n6"), account("n6", { name: "" })));
    await no(setDoc(A("accounts/n7"), account("n7", { bvn: "123" })));
  });
  it("can rename and archive, but not change currency; delete only during account deletion", async () => {
    await ok(setDoc(A("accounts/acc2"), account("acc2", { name: "Renamed", archived: true })));
    await no(setDoc(A("accounts/acc2"), account("acc2", { currency: "USD" })));
    await no(setDoc(A("accounts/acc2"), account("acc2", { createdAt: T + 1 })));
    await no(deleteDoc(A("accounts/acc2")));
    await ok(updateDoc(doc(alice(), "users/alice"), { deleting: true }));
    await ok(deleteDoc(A("accounts/acc2")));
  });
});

describe("transactions", () => {
  it("accepts income, expense and transfer", async () => {
    await ok(setDoc(A("transactions/a"), tx("a", { type: "income", categoryId: "salary" })));
    await ok(setDoc(A("transactions/b"), tx("b", { categoryId: "food", description: "Lunch" })));
    await ok(setDoc(A("transactions/c"), tx("c", { type: "transfer", destinationAccountId: "acc2" })));
  });
  it("rejects invalid amounts", async () => {
    for (const [i, v] of [0, -5, 10.5, "100"].entries()) await no(setDoc(A(`transactions/x${i}`), tx(`x${i}`, { amountMinor: v })));
  });
  it("rejects currency mismatch, unknown account and archived account", async () => {
    await no(setDoc(A("transactions/m1"), tx("m1", { currency: "USD" })));
    await no(setDoc(A("transactions/m2"), tx("m2", { accountId: "ghost" })));
    await no(setDoc(A("transactions/m3"), tx("m3", { accountId: "old" })));
  });
  it("rejects malformed transfers", async () => {
    await no(setDoc(A("transactions/t1"), tx("t1", { type: "transfer" })));
    await no(setDoc(A("transactions/t2"), tx("t2", { type: "transfer", destinationAccountId: "acc1" })));
    await no(setDoc(A("transactions/t3"), tx("t3", { type: "transfer", destinationAccountId: "usd" })));
    await no(setDoc(A("transactions/t4"), tx("t4", { type: "transfer", destinationAccountId: "old" })));
    await no(setDoc(A("transactions/t5"), tx("t5", { type: "transfer", destinationAccountId: "acc2", categoryId: "food" })));
    await no(setDoc(A("transactions/t6"), tx("t6", { type: "expense", destinationAccountId: "acc2" })));
    await no(setDoc(A("transactions/t7"), tx("t7", { type: "income", savingsGoalId: "g" })));
  });
  it("rejects wrong owner, id mismatch, bad status, unknown fields", async () => {
    await no(setDoc(A("transactions/o1"), tx("o1", { ownerId: "bob" })));
    await no(setDoc(A("transactions/o2"), tx("o2", { id: "different" })));
    await no(setDoc(A("transactions/o3"), tx("o3", { status: "void" })));
    await no(setDoc(A("transactions/o4"), tx("o4", { cardNumber: "4111" })));
  });
  it("edit and delete by owner; createdAt and owner immutable", async () => {
    await ok(setDoc(A("transactions/t0"), tx("t0", { amountMinor: 2500, updatedAt: T + 5 })));
    await no(setDoc(A("transactions/t0"), tx("t0", { createdAt: T + 99 })));
    await ok(deleteDoc(A("transactions/t0")));
  });
});

describe("budgets and savings goals", () => {
  it("budgets: valid monthly and custom; rejects bad values", async () => {
    await ok(setDoc(A("budgets/b1"), budget("b1")));
    await ok(setDoc(A("budgets/b2"), budget("b2", { period: "custom", startAt: T, endAt: T + 1000, categoryId: "food" })));
    await no(setDoc(A("budgets/b3"), budget("b3", { period: "custom" })));
    await no(setDoc(A("budgets/b4"), budget("b4", { period: "custom", startAt: T, endAt: T })));
    await no(setDoc(A("budgets/b5"), budget("b5", { amountMinor: 0 })));
    await no(setDoc(A("budgets/b6"), budget("b6", { warnPct: 0 })));
    await no(setDoc(A("budgets/b7"), budget("b7", { warnPct: 101 })));
    await no(setDoc(A("budgets/b8"), budget("b8", { period: "weekly" })));
  });
  it("savings goals: account must exist in the same currency", async () => {
    await ok(setDoc(A("savingsGoals/s1"), saving("s1")));
    await no(setDoc(A("savingsGoals/s2"), saving("s2", { currency: "USD" })));
    await no(setDoc(A("savingsGoals/s3"), saving("s3", { accountId: "ghost" })));
    await no(setDoc(A("savingsGoals/s4"), saving("s4", { targetMinor: 0 })));
    await no(setDoc(A("savingsGoals/s5"), saving("s5", { status: "done" })));
  });
});

describe("habits, habit logs and goals", () => {
  it("habits: valid; rejects empty schedule, bad status, zero target", async () => {
    await ok(setDoc(A("habits/h2"), habit("h2", { target: 30, unit: "min" })));
    await no(setDoc(A("habits/h3"), habit("h3", { schedule: [] })));
    await no(setDoc(A("habits/h4"), habit("h4", { status: "paused" })));
    await no(setDoc(A("habits/h5"), habit("h5", { target: 0 })));
    await no(setDoc(A("habits/h6"), habit("h6", { startDate: "1 Dec 2026" })));
  });
  it("logs: id must be habitId_date, habit must exist, date and value valid", async () => {
    await ok(setDoc(A("habitLogs/h1_2026-12-15"), log("h1", "2026-12-15")));
    await ok(setDoc(A("habitLogs/h1_2026-12-16"), log("h1", "2026-12-16", { value: 20, note: "ok" })));
    await no(setDoc(A("habitLogs/random"), log("h1", "2026-12-17", { id: "random" })));
    await no(setDoc(A("habitLogs/h1_2026-12-18"), log("h1", "2026-12-19", { id: "h1_2026-12-18" })));
    await no(setDoc(A("habitLogs/ghost_2026-12-15"), log("ghost", "2026-12-15")));
    await no(setDoc(A("habitLogs/h1_bad"), log("h1", "bad")));
    await no(setDoc(A("habitLogs/h1_2026-12-20"), log("h1", "2026-12-20", { value: -1 })));
  });
  it("life goals: valid; rejects bad type, priority and status", async () => {
    await ok(setDoc(A("lifeGoals/g1"), lifeGoal("g1")));
    await ok(setDoc(A("lifeGoals/g2"), lifeGoal("g2", { milestones: [{ id: "m", title: "a", done: false }], progress: [{ date: "2026-12-15", value: 3, note: "" }], deadline: "2027-01-01" })));
    await no(setDoc(A("lifeGoals/g3"), lifeGoal("g3", { type: "wealth" })));
    await no(setDoc(A("lifeGoals/g4"), lifeGoal("g4", { priority: "urgent" })));
    await no(setDoc(A("lifeGoals/g5"), lifeGoal("g5", { status: "deleted" })));
    await no(setDoc(A("lifeGoals/g6"), lifeGoal("g6", { targetValue: 0 })));
  });
});

describe("Minimum Viable Day, notes and statement imports", () => {
  const note = (id: string, o: object = {}) => ({ id, ownerId: "alice", kind: "idea", text: "Try a weekly review", remindOn: null, done: false, createdAt: T, updatedAt: T, ...o });
  it("habits accept a minimum version and reject malformed ones", async () => {
    await ok(setDoc(A("habits/m1"), habit("m1", { minimum: { label: "Read 2 pages", target: null } })));
    await ok(setDoc(A("habits/m2"), habit("m2", { target: 30, unit: "min", minimum: { label: "5 min", target: 5 } })));
    await ok(setDoc(A("habits/m3"), habit("m3", { minimum: null })));
    await no(setDoc(A("habits/m4"), habit("m4", { minimum: "tiny" })));
    await no(setDoc(A("habits/m5"), habit("m5", { minimum: { label: "x", target: 0 } })));
  });
  it("habit logs accept a boolean minimum flag only", async () => {
    await ok(setDoc(A("habitLogs/h1_2026-12-21"), log("h1", "2026-12-21", { minimum: true })));
    await no(setDoc(A("habitLogs/h1_2026-12-22"), log("h1", "2026-12-22", { minimum: "yes" })));
  });
  it("notes: valid kinds and dates; rejects empty, oversize, bad kind or date, extra fields", async () => {
    await ok(setDoc(A("notes/n1"), note("n1")));
    await ok(setDoc(A("notes/n2"), note("n2", { kind: "reminder", remindOn: "2026-12-30" })));
    await no(setDoc(A("notes/n3"), note("n3", { text: "" })));
    await no(setDoc(A("notes/n4"), note("n4", { text: "x".repeat(1001) })));
    await no(setDoc(A("notes/n5"), note("n5", { kind: "secret" })));
    await no(setDoc(A("notes/n6"), note("n6", { remindOn: "tomorrow" })));
    await no(setDoc(A("notes/n7"), note("n7", { extra: 1 })));
    await no(setDoc(doc(bob(), "users/alice/notes/n8"), note("n8")));
    await ok(deleteDoc(A("notes/n1")));
  });
  it("imported transactions carry a string importId", async () => {
    await ok(setDoc(A("transactions/imp_1"), tx("imp_1", { type: "income", importId: "batch-1" })));
    await no(setDoc(A("transactions/imp_2"), tx("imp_2", { importId: 5 })));
    await no(setDoc(A("transactions/imp_3"), tx("imp_3", { importId: "x".repeat(65) })));
  });
  it("a batch of 20 imported transactions is accepted (checks the rules' lookup limit for batched writes)", async () => {
    const batch = writeBatch(alice());
    for (let i = 0; i < 20; i++) batch.set(A(`transactions/imp_b${i}`), tx(`imp_b${i}`, { type: i % 2 ? "income" : "expense", importId: "batch-2", amountMinor: 100 + i }));
    await ok(batch.commit());
  });
});

describe("friction answers and reviews", () => {
  const obs = (habitId: string, weekStart: string, o: object = {}) => ({ id: `${habitId}_${weekStart}`, ownerId: "alice", habitId, weekStart, reason: "busy", note: "", createdAt: T, updatedAt: T, ...o });
  const review = (kind: string, period: string, o: object = {}) => ({ id: `${kind}_${period}`, ownerId: "alice", kind, period, wentWell: "Walked", didntGoWell: "", obstacles: "", change: "", createdAt: T, updatedAt: T, ...o });
  it("obstacle answers: id must be habitId_weekStart, valid reason, short note", async () => {
    await ok(setDoc(A("obstacles/h1_2026-12-14"), obs("h1", "2026-12-14")));
    await ok(setDoc(A("obstacles/h1_2026-12-14"), obs("h1", "2026-12-14", { reason: "tired", updatedAt: T + 1 })));
    await no(setDoc(A("obstacles/wrong"), obs("h1", "2026-12-21", { id: "wrong" })));
    await no(setDoc(A("obstacles/h1_2026-12-21"), obs("h1", "2026-12-21", { reason: "lazy" })));
    await no(setDoc(A("obstacles/h1_2026-12-28"), obs("h1", "2026-12-28", { note: "x".repeat(301) })));
    await no(setDoc(A("obstacles/h1_bad"), obs("h1", "bad")));
    await no(setDoc(doc(bob(), "users/alice/obstacles/h1_2027-01-04"), obs("h1", "2027-01-04")));
  });
  it("reviews: id must be kind_period, valid kind, bounded text, owner only", async () => {
    await ok(setDoc(A("reviews/week_2026-12-14"), review("week", "2026-12-14")));
    await ok(setDoc(A("reviews/month_2026-12-01"), review("month", "2026-12-01", { change: "Fewer goals" })));
    await ok(setDoc(A("reviews/day_2026-12-15"), review("day", "2026-12-15")));
    await no(setDoc(A("reviews/year_2026-01-01"), review("year", "2026-01-01")));
    await no(setDoc(A("reviews/week_x"), review("week", "2026-12-21", { id: "week_x" })));
    await no(setDoc(A("reviews/week_2026-12-28"), review("week", "2026-12-28", { wentWell: "x".repeat(2001) })));
    await no(getDoc(doc(bob(), "users/alice/reviews/week_2026-12-14")));
  });
});

describe("recurring items and weekly budgets", () => {
  const rec = (id: string, o: object = {}) => ({ id, ownerId: "alice", type: "expense", amountMinor: 6000000, currency: "NGN", accountId: "acc1", categoryId: "rent", description: "Rent", notes: "", frequency: "monthly", startDate: "2026-12-05", endDate: null, skipThrough: null, active: true, createdAt: T, updatedAt: T, ...o });
  it("accepts valid recurring items, including transfers", async () => {
    await ok(setDoc(A("recurring/r1"), rec("r1")));
    await ok(setDoc(A("recurring/r2"), rec("r2", { type: "transfer", destinationAccountId: "acc2", categoryId: undefined })));
  });
  it("rejects bad amounts, frequency, dates, currency mismatch, unknown account and malformed transfers", async () => {
    await no(setDoc(A("recurring/b1"), rec("b1", { amountMinor: 0 })));
    await no(setDoc(A("recurring/b2"), rec("b2", { frequency: "daily" })));
    await no(setDoc(A("recurring/b3"), rec("b3", { startDate: "5 Dec" })));
    await no(setDoc(A("recurring/b4"), rec("b4", { currency: "USD" })));
    await no(setDoc(A("recurring/b5"), rec("b5", { accountId: "ghost" })));
    await no(setDoc(A("recurring/b6"), rec("b6", { type: "transfer" })));
    await no(setDoc(A("recurring/b7"), rec("b7", { type: "transfer", destinationAccountId: "acc1" })));
    await no(setDoc(A("recurring/b8"), rec("b8", { type: "expense", destinationAccountId: "acc2" })));
    await no(setDoc(A("recurring/b9"), rec("b9", { active: "yes" })));
    await no(setDoc(doc(bob(), "users/alice/recurring/b10"), rec("b10")));
  });
  it("recording an occurrence uses the deterministic transaction id and is idempotent", async () => {
    await ok(setDoc(A("transactions/rec_r1_2026-12-05"), tx("rec_r1_2026-12-05", { categoryId: "rent" })));
    await ok(setDoc(A("transactions/rec_r1_2026-12-05"), tx("rec_r1_2026-12-05", { categoryId: "rent", updatedAt: T + 1 })));
  });
  it("weekly budgets are accepted; unknown periods are not", async () => {
    await ok(setDoc(A("budgets/w1"), budget("w1", { period: "weekly" })));
    await no(setDoc(A("budgets/w2"), budget("w2", { period: "daily" })));
  });
});

describe("activities and new transaction fields", () => {
  const activity = (o: object = {}) => ({ id: "a1", ownerId: "alice", title: "Match", category: "Football", subcategory: "", date: "2027-01-01", time: "", organisation: "", location: "", description: "", link: "", durationMin: 90, costMinor: null, currency: "NGN", status: "completed", details: { goals: 2 }, goalId: "", createdAt: T, updatedAt: T, ...o });

  it("lets only the owner write and read a valid activity", async () => {
    await ok(setDoc(A("activities/a1"), activity()));
    await no(getDoc(doc(bob(), "users/alice/activities/a1")));
    await no(getDoc(doc(anon(), "users/alice/activities/a1")));
  });
  it("rejects a bad status, unknown field or negative cost", async () => {
    await no(setDoc(A("activities/a1"), activity({ status: "attended" })));
    await no(setDoc(A("activities/a1"), activity({ extra: true })));
    await no(setDoc(A("activities/a1"), activity({ costMinor: -1 })));
  });
  it("validates scope and payment method", async () => {
    await ok(setDoc(A("transactions/t1"), tx("t1", { scope: "business", paymentMethod: "Cash", categoryId: "custom:Data" })));
    await no(setDoc(A("transactions/t2"), tx("t2", { scope: "other" })));
  });
});
