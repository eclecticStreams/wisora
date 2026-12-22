import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";
export const metadata: Metadata = { title: "Terms of Use" };
export default function Terms() {
  return (
    <LegalPage title="Terms of Use" updated="15 December 2026">
      <h2>What Wisora is</h2><p>Wisora is a personal organisation tool for recording and reviewing your money, habits and goals. Money in Wisora is a record you keep by hand. Wisora is not a bank, payment service, wallet or financial institution. It does not hold, move or process real money and is not connected to any financial account.</p>
      <h2>Not advice</h2><p>Information and calculations in Wisora (balances, budgets, savings pace, streaks and summaries) are based only on what you enter. They are not financial, legal, tax, medical or professional advice, and they may differ from your real balances.</p>
      <h2>Your account and responsibilities</h2>
      <ul><li>Keep your sign-in details secure and tell us if you suspect unauthorised access.</li><li>Keep your records accurate. You are responsible for the decisions you make using them.</li><li>Do not use Wisora unlawfully or try to disrupt or access other people's data.</li></ul>
      <h2>Your data</h2><p>You own the information you enter. You can export it or delete your account at any time in Settings. See the Privacy Policy for how data is handled.</p>
      <h2>Availability and changes</h2><p>Wisora is in early development and provided as is. Features may change, be unavailable or contain errors, and offline changes may fail to sync in some situations. Keep your own export if the information is important. [Describe any beta-programme terms.]</p>
      <h2>Liability</h2><p>[Limitation of liability, governing law and dispute resolution must be written and reviewed by a qualified Nigerian lawyer.]</p>
      <h2>Contact</h2><p>[Company name and contact email.]</p>
    </LegalPage>
  );
}
