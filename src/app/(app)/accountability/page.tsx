import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";
export const metadata: Metadata = { title: "Accountability" };
export default function Page() {
  return <ComingSoon title="Accountability" phase="Later" summary="Optionally share selected progress with someone you trust. You choose exactly what they can see." includes={["Invitations and revocable permissions","Check-ins and encouragement","Balances and transactions never shared by default"]} />;
}
