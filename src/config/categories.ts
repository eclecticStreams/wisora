export interface Category { id: string; label: string }
export const INCOME_CATEGORIES: Category[] = [
  { id: "salary", label: "Salary" }, { id: "freelance", label: "Freelance income" },
  { id: "business", label: "Business income" }, { id: "allowance", label: "Allowance" },
  { id: "gift", label: "Gifts" }, { id: "interest", label: "Interest" }, { id: "other_income", label: "Other income" },
];
export const EXPENSE_CATEGORIES: Category[] = [
  { id: "food", label: "Food" }, { id: "transport", label: "Transportation" }, { id: "rent", label: "Rent" },
  { id: "education", label: "Education" }, { id: "subscriptions", label: "Subscriptions" },
  { id: "entertainment", label: "Entertainment" }, { id: "shopping", label: "Shopping" },
  { id: "health", label: "Health" }, { id: "utilities", label: "Utilities" }, { id: "other_expense", label: "Other expenses" },
];
export const ALL_CATEGORIES = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];
export const categoryLabel = (id?: string) => (id?.startsWith("custom:") ? id.slice(7) || "Uncategorised" : id ? ALL_CATEGORIES.find((c) => c.id === id)?.label ?? "Uncategorised" : "Uncategorised");
