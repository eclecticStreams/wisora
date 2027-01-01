export const SITE = {
  name: "Wisora",
  tagline: "Decide better. Act easier. Live better.",
  description:
    "Wisora is a personal operating system for managing money by hand, building habits and making progress on goals, designed to work offline.",
} as const;

export type NavStatus = "live" | "soon";
export interface NavItem {
  href: string;
  label: string;
  icon: "Home" | "Wallet" | "Repeat" | "Target" | "Users" | "Sparkles" | "BarChart3" | "Bell" | "NotebookPen" | "ClipboardCheck" | "Scale" | "Settings" | "Clock";
  status: NavStatus;
  phase?: string;
  mobile?: boolean;
}

export const NAV: NavItem[] = [
  { href: "/home", label: "Home", icon: "Home", status: "live", mobile: true },
  { href: "/activity", label: "Activity", icon: "Clock", status: "live", mobile: true },
  { href: "/reports", label: "Reports", icon: "BarChart3", status: "live" },
  { href: "/trends", label: "Trends", icon: "BarChart3", status: "live" },
  { href: "/money", label: "Money", icon: "Wallet", status: "live", mobile: true },
  { href: "/habits", label: "Habits", icon: "Repeat", status: "live", mobile: true },
  { href: "/goals", label: "Goals", icon: "Target", status: "live", mobile: true },
  { href: "/ai-coach", label: "AI Coach", icon: "Sparkles", status: "soon", phase: "Later" },
  { href: "/review", label: "Review", icon: "ClipboardCheck", status: "live" },
  { href: "/balance", label: "Life Load", icon: "Scale", status: "live" },
  { href: "/notes", label: "Notes", icon: "NotebookPen", status: "live" },
  { href: "/accountability", label: "Accountability", icon: "Users", status: "soon", phase: "Later" },
  { href: "/analytics", label: "Analytics", icon: "BarChart3", status: "live" },
  { href: "/notifications", label: "Notifications", icon: "Bell", status: "live" },
  { href: "/settings", label: "Settings", icon: "Settings", status: "live" },
];
