"use client";

import { CheckIcon, CopyIcon, MailIcon, ShareIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { showGooeyNotice } from "@/components/ui/gooey-notice";
import { formatBytes, formatDayTime } from "@/lib/transfers/format";
import type { PublicTransfer } from "@/lib/transfers/types";

export function LinkReady({
  transfer,
  onClose,
  onReplace,
}: {
  transfer: PublicTransfer;
  onClose: () => void;
  onReplace: (fileId: string, file: File) => void;
}) {
  const [svg, setSvg] = useState("");
  const [copied, setCopied] = useState(false);
  const total = transfer.files.reduce((sum, file) => sum + file.size, 0);
  const href = `${typeof window === "undefined" ? "" : window.location.origin}/t#${transfer.token}`;

  useEffect(() => {
    if (new Date(transfer.expiresAt).getTime() > Date.now()) return;
    showGooeyNotice({ title: "Link expired", expiresAt: transfer.expiresAt });
  }, [transfer.expiresAt, transfer.token]);

  useEffect(() => {
    if (!href) return;
    let cancelled = false;
    import("qrcode").then((QR) =>
      QR.toString(href, {
        type: "svg",
        margin: 1,
        width: 220,
        color: { dark: "#0D0E11", light: "#FFFFFF" },
      }).then((markup) => {
        if (!cancelled) setSvg(markup);
      }),
    );
    return () => {
      cancelled = true;
    };
  }, [href]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
      showGooeyNotice({ title: "Link copied", expiresAt: transfer.expiresAt });
    } catch {
      toast.error("Could not copy the link.");
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: transfer.title, url: href });
        return;
      } catch {
        return;
      }
    }
    await copy();
  }

  const mailto = `mailto:${transfer.recipients.join(",")}?subject=${encodeURIComponent(transfer.title)}&body=${encodeURIComponent(href)}`;

  return (
    <section className="mx-auto flex min-h-full w-full max-w-xl flex-col px-4 pt-2 pb-4 lg:px-0">
      <div className="flex justify-start">
        <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
          <XIcon />
        </Button>
      </div>
      <div className="mt-4 flex flex-col items-center text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary-solid text-primary-foreground">
          <CheckIcon className="size-6" />
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Link ready</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {transfer.files.length} files · {formatBytes(total)}
          {transfer.e2ee ? " · encrypted" : ""}
        </p>
      </div>
      <div className="mt-5 flex justify-center rounded-2xl border bg-white p-4">
        {svg ? (
          <div
            className="size-[220px] [&_svg]:size-full"
            role="img"
            aria-label={`QR code for ${transfer.title}`}
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <div className="size-[220px]" aria-hidden="true" />
        )}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <a href={href} className="focus-ring min-w-0 flex-1 truncate rounded-lg border bg-card px-3 py-2 font-mono text-xs">
          {href.replace(/^https?:\/\//, "")}
        </a>
        <Button type="button" className="relative z-30" onClick={copy}>
          <CopyIcon data-icon="inline-start" />
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <dl className="mt-3 divide-y rounded-2xl border bg-card text-sm">
        <Row label="Expires" value={formatDayTime(transfer.expiresAt)} />
        <Row label="Password" value={transfer.passwordRequired ? "On" : "Off"} />
        <Row
          label="Downloads"
          value={transfer.downloadLimit ? `${transfer.downloadCount} of ${transfer.downloadLimit}` : "No limit"}
        />
        <Row label="Notify me" value={transfer.notify === "off" ? "Off" : transfer.notify === "first" ? "First download" : "Every download"} />
      </dl>
      {transfer.delivery === "email" ? (
        <p className="mt-3 text-xs text-muted-foreground">Email is not connected yet. Copy the link and send it yourself.</p>
      ) : null}
      <details className="mt-4">
        <summary className="focus-ring cursor-pointer rounded-sm text-xs font-medium text-muted-foreground">Replace a file</summary>
        <ul className="mt-2 flex flex-col gap-2">
          {transfer.files.map((file) => (
            <li key={file.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate">{file.name}</span>
              <label className="shrink-0 cursor-pointer rounded-sm text-xs font-medium text-primary-ink focus-within:shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--ring)]">
                Replace
                <input
                  type="file"
                  className="sr-only"
                  aria-label={`Replace ${file.name}`}
                  onChange={(event) => {
                    const next = event.target.files?.[0];
                    if (next) onReplace(file.id, next);
                    event.target.value = "";
                  }}
                />
              </label>
            </li>
          ))}
        </ul>
      </details>
      <div className="mt-auto flex gap-2 pt-6">
        <Button type="button" variant="outline" className="h-11 flex-1" asChild>
          <a href={mailto}>
            <MailIcon data-icon="inline-start" />
            Email
          </a>
        </Button>
        <Button type="button" className="relative z-30 h-11 flex-1" onClick={share}>
          <ShareIcon data-icon="inline-start" />
          Share
        </Button>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
