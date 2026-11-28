"use client";

import { useEffect, useState } from "react";

import { AppShell } from "@/components/shell/app-shell";
import { ThemeToggle } from "@/components/theme-toggle";
import { formatBytes } from "@/lib/transfers/format";

export default function SettingsPage() {
  return (
    <AppShell>
      <Settings />
    </AppShell>
  );
}

function Settings() {
  const [meta, setMeta] = useState<{ storage?: string; store?: string; maxFileBytes?: number } | null>(null);

  useEffect(() => {
    fetch("/api/meta")
      .then((response) => response.json())
      .then(setMeta)
      .catch(() => undefined);
  }, []);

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
          Files: {meta?.storage === "blob" ? "Vercel Blob" : "this machine"}. Records: {meta?.store ?? "…"}. Largest file:{" "}
          {meta?.maxFileBytes ? formatBytes(meta.maxFileBytes) : "…"}.
        </p>
      </section>
    </div>
  );
}
