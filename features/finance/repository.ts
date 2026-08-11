import { addDoc, collection, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { db } from "../../lib/firebase/client";
export const financeCollection = (userId: string, name: "accounts" | "transactions" | "budgets" | "savingsGoals") => collection(db, "users", userId, name);
export const createFinanceRecord = (userId: string, name: "accounts" | "transactions" | "budgets" | "savingsGoals", data: Record<string, unknown>) => addDoc(financeCollection(userId, name), data);
export const updateFinanceRecord = (userId: string, name: "accounts" | "transactions" | "budgets" | "savingsGoals", id: string, data: Record<string, unknown>) => updateDoc(doc(db, "users", userId, name, id), data);
export const deleteFinanceRecord = (userId: string, name: "accounts" | "transactions" | "budgets" | "savingsGoals", id: string) => deleteDoc(doc(db, "users", userId, name, id));
