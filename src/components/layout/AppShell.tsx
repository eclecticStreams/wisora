"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BarChart3, Bell, ClipboardCheck, Clock, Home, Menu, NotebookPen, Scale, Repeat, Settings, Sparkles, Target, Users, Wallet, X, LogOut, type LucideIcon } from "lucide-react";
import { NAV, type NavItem } from "@/config/site";
import { Logo } from "@/components/ui/Logo";
import { Badge, Button } from "@/components/ui";
import { OfflineBanner, SyncStatus } from "@/features/offline/SyncStatus";
import { QuickCapture } from "@/features/capture/QuickCapture";
import { LogoutButton } from "@/features/offline/LogoutButton";
import { startConnectivityTracking } from "@/features/offline/sync";

const ICONS: Record<NavItem["icon"], LucideIcon> = { Home, Wallet, Repeat, Target, Users, Sparkles, BarChart3, Bell, NotebookPen, ClipboardCheck, Scale, Settings, Clock };

function NavLink({ item, active, onClick }: { item: NavItem; active: boolean; onClick?: () => void }) {
  const Icon = ICONS[item.icon];
  return (
    <Link href={item.href} onClick={onClick} aria-current={active ? "page" : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium ${active ? "bg-surface-2 text-text" : "text-muted hover:bg-surface-2 hover:text-text"}`}>
      <Icon className="size-5 shrink-0" aria-hidden />
      <span className="flex-1">{item.label}</span>
      {item.status === "soon" && <Badge>{item.phase}</Badge>}
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  useEffect(() => startConnectivityTracking(), []);
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[17rem_1fr] print:block">
      <aside className="print:!hidden sticky top-0 hidden h-dvh flex-col gap-6 border-r border-border bg-surface p-4 md:flex">
        <Link href="/home" className="px-2 pt-2" aria-label="Wisora home"><Logo /></Link>
        <nav aria-label="Primary" className="flex flex-1 flex-col gap-1 overflow-y-auto">
          {NAV.map((i) => <NavLink key={i.href} item={i} active={isActive(i.href)} />)}
        </nav>
        <SyncStatus />
        <LogoutButton className="justify-start"><LogOut className="size-5" aria-hidden /> Log out</LogoutButton>
      </aside>

      <div className="flex min-w-0 flex-col pb-20 md:pb-0">
        <header className="print:hidden sticky top-0 z-20 flex items-center justify-between border-b border-border bg-surface/95 px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden">
          <Link href="/home" aria-label="Wisora home"><Logo size={30} /></Link>
          <div className="flex items-center gap-1"><SyncStatus /><Button variant="ghost" onClick={() => setOpen(true)} aria-label="Open menu" aria-haspopup="dialog"><Menu className="size-5" aria-hidden /></Button></div>
        </header>
        <OfflineBanner />
        <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 md:px-8 md:py-10">{children}</main>
      </div>

      <nav aria-label="Primary mobile" className="print:hidden fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV.filter((i) => i.mobile).map((i) => {
          const Icon = ICONS[i.icon];
          const active = isActive(i.href);
          return (
            <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${active ? "text-primary" : "text-muted"}`}>
              <Icon className="size-5" aria-hidden />{i.label === "AI Coach" ? "AI" : i.label}
            </Link>
          );
        })}
      </nav>

      <QuickCapture />

      {open && (
        <div className="fixed inset-0 z-30 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-black/50" aria-label="Close menu" onClick={() => setOpen(false)} tabIndex={-1} />
          <div className="absolute inset-y-0 right-0 flex w-[min(20rem,90vw)] flex-col gap-2 bg-surface p-4">
            <div className="flex justify-end"><Button ref={closeRef} variant="ghost" onClick={() => setOpen(false)} aria-label="Close menu"><X className="size-5" aria-hidden /></Button></div>
            <nav aria-label="All sections" className="flex flex-1 flex-col gap-1 overflow-y-auto">
              {NAV.map((i) => <NavLink key={i.href} item={i} active={isActive(i.href)} onClick={() => setOpen(false)} />)}
            </nav>
            <LogoutButton variant="secondary"><LogOut className="size-5" aria-hidden /> Log out</LogoutButton>
          </div>
        </div>
      )}
    </div>
  );
}
