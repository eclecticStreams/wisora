import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";
export const metadata: Metadata = { title: "Privacy Policy" };
export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy" updated="15 December 2026">
      <p>Wisora helps you track your own money, habits and goals. This policy explains what information Wisora handles and the choices you have.</p>
      <h2>Who is responsible</h2><p>[Company name, registered address and contact email for data protection enquiries.] Wisora is intended to be operated in line with the Nigeria Data Protection Act 2023. [Confirm registration and any Data Protection Officer details.]</p>
      <h2>What we collect</h2>
      <ul><li>Account details: your name, email address and sign-in method (email and password, or Google where enabled).</li>
        <li>Preferences: currency, timezone, theme, focus areas and notification choices.</li>
        <li>What you enter: accounts you name, transactions, budgets, savings goals, habits, habit entries, goals, milestones and notes.</li></ul>
      <h2>What we do not collect</h2><p>Wisora is a manual tracker. It never asks for or stores your BVN, NIN, bank account numbers, card details or banking logins, and it does not connect to banks or wallets. Please do not type such details into notes or descriptions.</p>
      <h2>How it is used</h2><p>Your information is used only to run the app for you: to sign you in, store and show your records, calculate your balances, streaks and progress, and keep your data in sync across your devices. [State any analytics or product-improvement use, or confirm there is none.] Wisora does not sell your information.</p>
      <h2>Where it is stored and who processes it</h2><p>Your data is stored with Google Firebase (Authentication and Cloud Firestore) and the website is hosted on Vercel. These providers process data on our behalf. [Confirm the data-location settings and any cross-border transfer safeguards.]</p>
      <h2>On your device</h2><p>To work offline, Wisora keeps a copy of your records in your browser's storage (IndexedDB) and stores your sign-in session and theme choice locally. Logging out clears the saved copy of your records from that device. Anyone who can use an unlocked, signed-in device can see this data, so keep your device secure.</p>
      <h2>Your rights and choices</h2>
      <ul><li>Export: Settings lets you download all your data as JSON and your transactions as CSV.</li><li>Correct: you can edit or delete your records at any time.</li><li>Delete: Settings lets you permanently delete your account and all records.</li><li>Other requests: contact [email].</li></ul>
      <h2>Sharing</h2><p>Your records are private to your account. Features for sharing progress with other people are not available yet; if they are added, sharing will be off by default and you will choose exactly what is shared.</p>
      <h2>Retention and security</h2><p>Records are kept until you delete them or delete your account. Access to your records is restricted to your signed-in account by security rules. No system is perfectly secure. [Describe breach-notification process.]</p>
      <h2>Children</h2><p>[State the minimum age for using Wisora and how it is handled.]</p>
      <h2>Changes</h2><p>We will update this page when practices change and show the date above.</p>
    </LegalPage>
  );
}
