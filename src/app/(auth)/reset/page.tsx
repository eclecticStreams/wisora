import type { Metadata } from "next";
import { AuthForm } from "@/features/auth/AuthForm";
export const metadata: Metadata = { title: "Reset" };
export default function Page() { return <AuthForm mode="reset" />; }
