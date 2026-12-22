import type { Metadata } from "next";
import { ComingSoon } from "@/components/ui/ComingSoon";
export const metadata: Metadata = { title: "AI Coach" };
export default function Page() {
  return <ComingSoon title="AI Coach" phase="Later" summary="AI support that works from information you authorise. It will not be built before your core data and permissions are trustworthy." includes={["Ask, plan and reflect modes","Clear separation of your records from assumptions","Controls to disable personalisation"]} />;
}
