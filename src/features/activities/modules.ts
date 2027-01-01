export type FieldDef = { key: string; label: string; type?: "number" | "date"; options?: string[] };
const t = (key: string, label: string): FieldDef => ({ key, label });
const n = (key: string, label: string): FieldDef => ({ key, label, type: "number" });
const d = (key: string, label: string): FieldDef => ({ key, label, type: "date" });
const o = (key: string, label: string, options: string[]): FieldDef => ({ key, label, options });

/** Extra fields shown when the category matches. Each saved record is separate, so history is never overwritten. */
export const MODULES: Record<string, FieldDef[]> = {
  "Football": [t("opponent", "Team or opponent"), t("position", "Position"), n("goals", "Goals"), n("assists", "Assists"), o("result", "Result", ["Win", "Draw", "Loss"])],
  "Event or seminar": [d("registeredOn", "Registration date"), o("mode", "Mode", ["Online", "Physical"]), t("certificate", "Certificate"), t("takeaways", "Key takeaways")],
  "Application": [o("stage", "Application stage", ["Draft", "Submitted", "Shortlisted", "Interview", "Accepted", "Rejected", "Withdrawn", "Expired"]), d("deadline", "Deadline"), d("interview", "Interview date")],
  "Creative work": [t("client", "Client"), d("completedOn", "Completion date"), o("delivery", "Delivery", ["Pending", "Delivered"]), n("revenue", "Revenue (in the currency under More details)")],
  "Social media": [t("account", "Platform and account"), n("followers", "Followers"), n("following", "Following"), n("reach", "Reach"), n("impressions", "Impressions"), n("views", "Views"), n("engagement", "Engagement"), n("posts", "Posts published")],
  "Academic": [t("course", "Course"), t("semester", "Semester"), t("score", "Score or grade"), n("gpa", "GPA"), n("cgpa", "CGPA")],
};
