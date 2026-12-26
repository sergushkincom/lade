import type { Metadata } from "next";

import { AppShell } from "@/components/shell/app-shell";
import { ThemeToggle } from "@/components/theme-toggle";
import { formatBytes } from "@/lib/transfers/format";
import { MAX_FILE_BYTES } from "@/lib/transfers/limits";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <AppShell>
      <Settings />
    </AppShell>
  );
}

function Settings() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <section className="flex items-center justify-between rounded-2xl border bg-card px-4 py-3">
        <div>
          <h2 className="text-sm font-medium">Theme</h2>
          <p className="text-xs text-muted-foreground">Light or dark. Saved in this browser.</p>
        </div>
        <ThemeToggle />
      </section>
      <section className="rounded-2xl border bg-card px-4 py-3 text-sm">
        <h2 className="font-medium">Storage</h2>
        <p className="mt-2 text-muted-foreground">
          Files stay in this browser. Largest file: {formatBytes(MAX_FILE_BYTES)}.
        </p>
      </section>
    </div>
  );
}
