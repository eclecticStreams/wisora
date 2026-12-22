"use client";
import type { ReactNode } from "react";
import { Notice, Spinner } from "@/components/ui";
import { useFinance } from "@/features/finance/FinanceProvider";
import { useLife } from "@/features/life/LifeProvider";

function Gate({ children }: { children: ReactNode }) {
  const life = useLife(), fin = useFinance();
  const error = life.error ?? fin.error;
  if (error) return <Notice tone="error">{error}</Notice>;
  if (life.loading || fin.loading) return <Spinner label="Loading your records" />;
  return <>{children}</>;
}
export default function PlanLayout({ children }: { children: ReactNode }) {
  return <Gate>{children}</Gate>;
}
