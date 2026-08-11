export type AccountType = "cash" | "bank" | "mobile_money" | "credit" | "investment";
export type TransactionType = "income" | "expense" | "transfer";
export type Account = { id: string; name: string; type: AccountType; currency: string; initialBalance: number; currentBalance: number; isActive: boolean; createdAt: string; updatedAt: string };
export type Transaction = { id: string; type: TransactionType; amount: number; currency: string; accountId: string; toAccountId?: string; categoryId?: string; description: string; notes?: string; date: string; createdAt: string; updatedAt: string };
export type Budget = { id: string; categoryId: string; month: string; limit: number; warningThreshold: number; isActive: boolean };
export type SavingsGoal = { id: string; name: string; targetAmount: number; currentAmount: number; deadline?: string; isActive: boolean };
