"use client";

import { ArrowLeftRightIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useShellQuery } from "@/components/shell/app-shell";
import { ExpiryMeter } from "@/components/transfer/expiry-meter";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { manageTokenFor } from "@/lib/client/session";
import { formatDay } from "@/lib/transfers/format";
import { EXPIRY_OPTIONS, type ExpiryId, type PublicTransfer } from "@/lib/transfers/types";
import { cn } from "@/lib/utils";

type Tone = "ready" | "muted" | "warn" | "bad";

const toneClass: Record<Tone, string> = {
  ready: "bg-accent-soft text-primary",
  muted: "bg-surface-2 text-muted-foreground",
  warn: "bg-surface-2 text-foreground",
  bad: "bg-destructive/10 text-destructive",
};

export function SentList() {
  const query = useShellQuery().trim().toLowerCase();
  const [transfers, setTransfers] = useState<PublicTransfer[]>([]);
  const [now, setNow] = useState<number | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [managed, setManaged] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [revoke, setRevoke] = useState<PublicTransfer | null>(null);

  async function load() {
    try {
      const response = await fetch("/api/transfers");
      if (!response.ok) throw new Error("load");
      const data = (await response.json()) as { transfers?: PublicTransfer[] };
      setTransfers(data.transfers ?? []);
      setManaged(new Set((data.transfers ?? []).filter((item) => manageTokenFor(item.token)).map((item) => item.token)));
      setNow(Date.now());
      setPhase("ready");
    } catch {
      setPhase("error");
    }
  }

  useEffect(() => {
    const handle = window.setTimeout(() => {
      void load();
    }, 0);
    const tick = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      window.clearTimeout(handle);
      window.clearInterval(tick);
    };
  }, []);

  async function extend(transfer: PublicTransfer, expiry: ExpiryId) {
    const secret = manageTokenFor(transfer.token);
    if (!secret) {
      toast.error("Open this on the browser that sent the link.");
      return;
    }
    setBusy(transfer.token);
    try {
      const response = await fetch(`/api/transfers/${transfer.token}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", "x-lade-manage": secret },
        body: JSON.stringify({ action: "extend", expiry }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string; transfer?: PublicTransfer };
      if (!response.ok || !data.transfer) {
        toast.error(data.message ?? "Could not extend that transfer.");
        return;
      }
      toast.success(`Extended to ${formatDay(data.transfer.expiresAt)}`);
      await load();
    } catch {
      toast.error("Could not extend that transfer.");
    } finally {
      setBusy(null);
    }
  }

  async function confirmRevoke() {
    if (!revoke) return;
    const secret = manageTokenFor(revoke.token);
    const target = revoke;
    setRevoke(null);
    if (!secret) {
      toast.error("Open this on the browser that sent the link.");
      return;
    }
    setBusy(target.token);
    try {
      const response = await fetch(`/api/transfers/${target.token}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", "x-lade-manage": secret },
        body: JSON.stringify({ action: "status", status: "cancelled" }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) {
        toast.error(data.message ?? "Could not revoke that transfer.");
        return;
      }
      toast.success("Link revoked.");
      await load();
    } catch {
      toast.error("Could not revoke that transfer.");
    } finally {
      setBusy(null);
    }
  }

  const visible =
    now === null
      ? []
      : transfers.filter((transfer) => {
          if (!query) return true;
          const status = listedStatus(transfer, now).label.toLowerCase();
          const haystack = `${transfer.title} ${transfer.recipients.join(" ")} ${status}`;
          return haystack.toLowerCase().includes(query);
        });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 lg:px-8">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Transfers</h1>
          <p className="mt-1 text-sm text-muted-foreground">Links sent from this workspace.</p>
        </div>
        {transfers.length > 0 ? (
          <Button asChild className="shrink-0">
            <Link href="/">New transfer</Link>
          </Button>
        ) : null}
      </div>

      {phase === "loading" ? <p className="text-sm text-muted-foreground">Loading transfers</p> : null}
      {phase === "error" ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border bg-card px-4 py-6">
          <p className="text-sm">Could not load transfers.</p>
          <Button type="button" variant="outline" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : null}
      {phase === "ready" && transfers.length === 0 ? <EmptyState /> : null}
      {phase === "ready" && transfers.length > 0 && visible.length === 0 ? (
        <p className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          No transfers match that search.
        </p>
      ) : null}
      {phase === "ready" && now !== null && visible.length > 0 ? (
        <>
          <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
            <table className="w-full text-sm">
              <thead className="bg-surface-2 text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Title</th>
                  <th className="px-2 py-2 text-left font-medium">Recipients</th>
                  <th className="w-40 px-2 py-2 text-left font-medium">Expires</th>
                  <th className="w-28 px-2 py-2 text-right font-medium">Downloads</th>
                  <th className="w-28 px-2 py-2 text-left font-medium">Status</th>
                  <th className="w-44 px-4 py-2 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((transfer) => (
                  <tr key={transfer.token} className="border-t border-border">
                    <td className="px-4 py-3 font-medium">
                      <Link href={hrefFor(transfer)} className="block max-w-xs truncate hover:text-primary">
                        {transfer.title}
                      </Link>
                    </td>
                    <td className="max-w-56 px-2 py-3 text-muted-foreground">
                      <span className="block truncate" title={transfer.recipients.join(", ")}>
                        {recipientLabel(transfer)}
                      </span>
                    </td>
                    <td className="px-2 py-3">
                      <ExpiryMeter
                        expiresAt={transfer.expiresAt}
                        createdAt={transfer.createdAt}
                        now={now}
                        closed={transfer.status === "expired"}
                      />
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums">{downloadLabel(transfer)}</td>
                    <td className="px-2 py-3">
                      <StatusPill transfer={transfer} now={now} />
                    </td>
                    <td className="px-4 py-3">
                      <RowActions
                        transfer={transfer}
                        now={now}
                        busy={busy === transfer.token}
                        canManage={managed.has(transfer.token)}
                        onExtend={(expiry) => void extend(transfer, expiry)}
                        onRevoke={() => setRevoke(transfer)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="flex flex-col gap-3 lg:hidden">
            {visible.map((transfer) => (
              <li key={transfer.token} className="rounded-2xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={hrefFor(transfer)} className="block truncate font-medium">
                      {transfer.title}
                    </Link>
                    <p className="mt-1 truncate text-sm text-muted-foreground" title={transfer.recipients.join(", ")}>
                      {recipientLabel(transfer)}
                    </p>
                  </div>
                  <StatusPill transfer={transfer} now={now} />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">Expires</dt>
                    <dd className="mt-1">
                      <ExpiryMeter
                        expiresAt={transfer.expiresAt}
                        createdAt={transfer.createdAt}
                        now={now}
                        closed={transfer.status === "expired"}
                      />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Downloads</dt>
                    <dd className="mt-0.5 tabular-nums">{downloadLabel(transfer)}</dd>
                  </div>
                </dl>
                <div className="mt-3">
                  <RowActions
                    transfer={transfer}
                    now={now}
                    busy={busy === transfer.token}
                    canManage={managed.has(transfer.token)}
                    onExtend={(expiry) => void extend(transfer, expiry)}
                    onRevoke={() => setRevoke(transfer)}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <Dialog open={revoke !== null} onOpenChange={(open) => { if (!open) setRevoke(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke this link?</DialogTitle>
            <DialogDescription>
              {revoke ? `${revoke.title} will stop accepting downloads.` : "This link will stop accepting downloads."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRevoke(null)}>
              Keep
            </Button>
            <Button type="button" variant="destructive" onClick={() => void confirmRevoke()}>
              Revoke
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EmptyState() {
  return (
    <Empty className="border bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ArrowLeftRightIcon />
        </EmptyMedia>
        <EmptyTitle>No transfers yet</EmptyTitle>
        <EmptyDescription>Send a link and it will show up here, with who it went to and when it expires.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild>
          <Link href="/">New transfer</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function RowActions({
  transfer,
  now,
  busy,
  canManage,
  onExtend,
  onRevoke,
}: {
  transfer: PublicTransfer;
  now: number;
  busy: boolean;
  canManage: boolean;
  onExtend: (expiry: ExpiryId) => void;
  onRevoke: () => void;
}) {
  const revoked = listedStatus(transfer, now).label === "Revoked";
  const locked = busy || !canManage || revoked;
  return (
    <div
      className="flex items-center justify-start gap-2 lg:justify-end"
      title={canManage ? undefined : "Only the browser that sent this link can change it."}
    >
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="sm" disabled={locked}>
            Extend
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {EXPIRY_OPTIONS.map((option) => (
            <DropdownMenuItem key={option.id} onSelect={() => onExtend(option.id)}>
              {option.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button type="button" variant="destructive" size="sm" disabled={locked} onClick={onRevoke}>
        Revoke
      </Button>
    </div>
  );
}

function StatusPill({ transfer, now }: { transfer: PublicTransfer; now: number }) {
  const status = listedStatus(transfer, now);
  return (
    <span className={cn("inline-flex h-5 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap", toneClass[status.tone])}>
      {status.label}
    </span>
  );
}

function listedStatus(transfer: PublicTransfer, now: number): { label: string; tone: Tone } {
  if (transfer.status === "cancelled") return { label: "Revoked", tone: "bad" };
  if (transfer.status === "failed") return { label: "Failed", tone: "bad" };
  if (transfer.status === "uploading") return { label: "Uploading", tone: "muted" };
  if (transfer.status === "expired" || new Date(transfer.expiresAt).getTime() <= now) {
    return { label: "Expired", tone: "warn" };
  }
  return { label: "Active", tone: "ready" };
}

function recipientLabel(transfer: PublicTransfer) {
  if (transfer.recipients.length === 0) return transfer.delivery === "link" ? "Link only" : "No recipients";
  if (transfer.recipients.length <= 2) return transfer.recipients.join(", ");
  return `${transfer.recipients.slice(0, 2).join(", ")} +${transfer.recipients.length - 2}`;
}

function downloadLabel(transfer: PublicTransfer) {
  if (transfer.downloadLimit) return `${transfer.downloadCount} / ${transfer.downloadLimit}`;
  return String(transfer.downloadCount);
}

function hrefFor(transfer: PublicTransfer) {
  const manage = manageTokenFor(transfer.token);
  return manage ? `/s/${manage}` : `/t/${transfer.token}`;
}
