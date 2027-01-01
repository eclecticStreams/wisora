"use client";
import { useSyncExternalStore } from "react";
import { Button, Card } from "@/components/ui";
import { dismissInstall, installMode, promptInstall, subscribeInstall, type InstallMode } from "./install";

export function InstallPrompt() {
  const mode = useSyncExternalStore<InstallMode>(subscribeInstall, installMode, () => "hidden");
  if (mode === "hidden") return null;
  return (
    <Card className="my-4 space-y-3 p-4">
      <h2 className="font-bold">Install Wisora</h2>
      <p className="text-sm text-muted">{mode === "ios" ? "Tap your browser’s Share button, then choose “Add to Home Screen”." : "Add it to your device and open it like any other app."}</p>
      <div className="flex gap-2">
        {mode === "prompt" && <Button onClick={() => void promptInstall()}>Install</Button>}
        <Button variant="ghost" onClick={dismissInstall}>Not now</Button>
      </div>
    </Card>
  );
}
