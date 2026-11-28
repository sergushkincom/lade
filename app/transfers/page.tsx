"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/shell/app-shell";
import { manageTokenFor } from "@/lib/client/session";
import { formatBytes, formatDay } from "@/lib/transfers/format";
import type { PublicTransfer } from "@/lib/transfers/types";

export default function TransfersPage() {
  return (
    <AppShell>
      <TransferList />
    </AppShell>
  );
}

function TransferList() {
  const [transfers, setTransfers] = useState<PublicTransfer[]>([]);

  useEffect(() => {
    fetch("/api/transfers")
      .then((response) => response.json())
      .then((data: { transfers?: PublicTransfer[] }) => setTransfers(data.transfers ?? []))
      .catch(() => undefined);
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6 lg:px-8">
      <h1 className="text-2xl font-semibold tracking-tight">Transfers</h1>
      {transfers.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing sent from this workspace yet.{" "}
          <Link href="/" className="text-primary">
            Start a transfer
          </Link>
          .
        </p>
      ) : (
        <ul className="overflow-hidden rounded-2xl border bg-card">
          {transfers.map((transfer) => {
            const manage = manageTokenFor(transfer.token);
            const href = manage ? `/s/${manage}` : `/t/${transfer.token}`;
            const total = transfer.files.reduce((sum, file) => sum + file.size, 0);
            return (
              <li key={transfer.token} className="flex items-center justify-between gap-3 border-b px-4 py-3 last:border-b-0">
                <div className="min-w-0">
                  <Link href={href} className="block truncate font-medium">
                    {transfer.title}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {transfer.files.length} files · {formatBytes(total)} · {transfer.status}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{formatDay(transfer.expiresAt)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
