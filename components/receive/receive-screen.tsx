"use client";

import { CheckIcon, DownloadIcon, FileIcon, LockIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Logo } from "@/components/brand/logo";
import { ARCHIVE_KEY, DownloadAllBar, ProgressRing, useDownloadProgress, type Prepared } from "@/components/receive/download-feedback";
import { FileDeck } from "@/components/receive/file-deck";
import { FilePreview } from "@/components/receive/file-preview";
import { ExpiryMeter } from "@/components/transfer/expiry-meter";
import { Button } from "@/components/ui/button";
import { showGooeyNotice } from "@/components/ui/gooey-notice";
import { openDemoArchive, openDemoFile, viewTransfer } from "@/lib/demo/store";
import { formatBytes } from "@/lib/transfers/format";
import { previewKind } from "@/lib/transfers/preview";
import type { PublicFile, PublicTransfer, TransferView } from "@/lib/transfers/types";

export function ReceiveScreen({ token }: { token: string }) {
  const [view, setView] = useState<TransferView | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const expiredTold = useRef("");

  function reload() {
    try {
      setView(viewTransfer(token));
    } catch {
      setView({ state: "not-found" });
    }
  }

  useEffect(() => {
    if (!view) return;
    const expiresAt = view.state === "expired" ? view.expiresAt : view.state === "ready" ? view.transfer.expiresAt : null;
    if (!expiresAt) return;
    const past = view.state === "expired" || (now !== null && new Date(expiresAt).getTime() <= now);
    if (!past || expiredTold.current === expiresAt) return;
    expiredTold.current = expiresAt;
    showGooeyNotice({ title: "Link expired", expiresAt });
  }, [view, now]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setNow(Date.now());
      void reload();
    }, 0);
    const tick = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      window.clearTimeout(handle);
      window.clearInterval(tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="min-h-dvh overflow-x-clip bg-background">
      <header className="mx-auto flex w-full max-w-[440px] items-center justify-between px-4 py-4 md:max-w-[720px]">
        <Link href="/" aria-label="Lade home" className="focus-ring rounded-md">
          <Logo />
        </Link>
        <span className="text-sm text-muted-foreground">Secure download</span>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto flex min-h-[calc(100dvh-4.5rem)] w-full max-w-[440px] flex-col px-4 pb-6 outline-none md:max-w-[720px]">
        {view === null ? <p className="text-sm text-muted-foreground">Loading transfer</p> : null}
        {view && view.state !== "ready" ? <Status state={view} now={now} /> : null}
        {view?.state === "ready" ? (
          <Ready token={token} transfer={view.transfer} now={now} onReload={reload} />
        ) : null}
      </main>
    </div>
  );
}

function Ready({
  token,
  transfer,
  now,
  onReload,
}: {
  token: string;
  transfer: PublicTransfer;
  now: number | null;
  onReload: () => void;
}) {
  const total = transfer.files.reduce((sum, file) => sum + file.size, 0);
  const letter = transfer.senderName.slice(0, 1).toUpperCase();
  const [openId, setOpenId] = useState<string | null>(null);
  const [deckId, setDeckId] = useState<string | null>(transfer.files[0]?.id ?? null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const progress = useDownloadProgress();
  const running = progress.pendingKey !== null;

  async function downloadFile(file: PublicFile) {
    if (running) return;
    setError(null);
    const outcome = await progress.start({
      key: file.id,
      label: file.name,
      bytes: file.size,
      done: `Downloaded ${file.name}`,
      prepare: () => loadFile(token, file, password),
    });
    if (outcome.status === "error") setError(outcome.message);
    if (outcome.status === "done") onReload();
  }

  async function downloadAll() {
    if (running) return;
    setError(null);
    const outcome = await progress.start({
      key: ARCHIVE_KEY,
      label: "all files",
      bytes: total,
      done: "All files downloaded",
      prepare: () => loadArchive(token, transfer.title, password),
    });
    if (outcome.status === "error") setError(outcome.message);
    if (outcome.status === "done") onReload();
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-full bg-foreground text-sm font-medium text-background">
          {letter}
        </span>
        <div>
          <p className="text-sm font-medium">{transfer.senderName}</p>
          <p className="text-xs text-muted-foreground">
            sent you {transfer.files.length} {transfer.files.length === 1 ? "file" : "files"} · {formatBytes(total)}
          </p>
        </div>
      </div>
      <div>
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em]">{transfer.title}</h1>
        {transfer.message ? <p className="mt-2 text-sm text-muted-foreground">{transfer.message}</p> : null}
      </div>
      <ExpiryMeter
        expiresAt={transfer.expiresAt}
        createdAt={transfer.createdAt}
        now={now}
        closed={transfer.status === "expired"}
      />
      {transfer.e2ee ? (
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-xs text-muted-foreground">
          <LockIcon className="size-3" />
          End-to-end encrypted
        </span>
      ) : null}
      <FileDeck
        token={transfer.token}
        files={transfer.files}
        passwordRequired={transfer.passwordRequired}
        currentId={deckId}
        onCurrentChange={setDeckId}
      />
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {progress.status}
      </p>
      <ul className="flex flex-col gap-2">
        {transfer.files.map((file) => {
          const kind = previewKind(file.mime, file.size);
          const canPreview = kind === "pdf" || kind === "video";
          const open = openId === file.id;
          return (
            <li
              key={file.id}
              className={deckId === file.id ? "min-w-0 rounded-xl border border-foreground/15 bg-card" : "min-w-0 rounded-xl border bg-card"}
            >
              <div className="flex min-w-0 items-center gap-3 px-3 py-2.5">
                <FileThumb token={transfer.token} file={file} password={password} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{file.name}</span>
                  <span className="block text-xs text-muted-foreground tabular-nums">{formatBytes(file.size)}</span>
                </span>
                {canPreview ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="shrink-0"
                    aria-expanded={open}
                    aria-controls={`preview-${file.id}`}
                    onClick={() => setOpenId(open ? null : file.id)}
                  >
                    {open ? "Hide" : "Preview"}
                  </Button>
                ) : null}
                <FileDownloadButton
                  name={file.name}
                  spinning={progress.active?.key === file.id}
                  held={progress.pendingKey === file.id}
                  value={progress.active?.key === file.id ? progress.active.value : 0}
                  done={progress.done.has(file.id)}
                  blocked={running && progress.pendingKey !== file.id}
                  onClick={() => void downloadFile(file)}
                />
              </div>
              {open ? (
                <div id={`preview-${file.id}`} className="min-w-0 border-t">
                  <FilePreview
                    key={`${file.id}:${password}`}
                    token={transfer.token}
                    file={file}
                    password={password}
                    passwordRequired={transfer.passwordRequired}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {transfer.passwordRequired ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="receive-password" className="text-sm">
            Password from the sender
          </label>
          <div className="flex items-center gap-2 rounded-lg border border-primary bg-card px-3 focus-within:ring-3 focus-within:ring-ring">
            <LockIcon className="size-4 text-primary" aria-hidden="true" />
            <input
              id="receive-password"
              type="password"
              value={password}
              autoComplete="off"
              onChange={(event) => setPassword(event.target.value)}
              className="h-11 w-full bg-transparent text-sm outline-none"
            />
          </div>
        </div>
      ) : null}
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
      <div className="mt-auto pt-8">
        <Button
          type="button"
          className="relative z-30 h-12 w-full"
          disabled={running && progress.pendingKey !== ARCHIVE_KEY}
          aria-disabled={progress.pendingKey === ARCHIVE_KEY || undefined}
          aria-busy={progress.pendingKey === ARCHIVE_KEY || undefined}
          aria-label={
            progress.pendingKey === ARCHIVE_KEY
              ? "Downloading all files"
              : progress.done.has(ARCHIVE_KEY)
                ? "Done. All files downloaded"
                : undefined
          }
          onClick={() => void downloadAll()}
        >
          <span className="relative z-10 inline-flex items-center gap-1.5">
            {progress.done.has(ARCHIVE_KEY) && progress.active?.key !== ARCHIVE_KEY ? (
              <CheckIcon data-icon="inline-start" />
            ) : (
              <DownloadIcon data-icon="inline-start" />
            )}
            {progress.done.has(ARCHIVE_KEY) && progress.active?.key !== ARCHIVE_KEY ? "Done" : "Download all .zip"}
          </span>
          {progress.active?.key === ARCHIVE_KEY ? <DownloadAllBar value={progress.active.value} /> : null}
        </Button>
        <p className="mt-3 text-center text-xs text-muted-foreground">
          {transfer.downloadLimit
            ? `${transfer.downloadCount} of ${transfer.downloadLimit} downloads used`
            : transfer.downloadCount > 0
              ? `${transfer.downloadCount} downloads`
              : "No download limit"}
        </p>
      </div>
    </div>
  );
}

function FileDownloadButton({
  name,
  spinning,
  held,
  value,
  done,
  blocked,
  onClick,
}: {
  name: string;
  spinning: boolean;
  held: boolean;
  value: number;
  done: boolean;
  blocked: boolean;
  onClick: () => void;
}) {
  const finished = done && !held;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="shrink-0"
      aria-label={held ? `Downloading ${name}` : finished ? `Downloaded ${name}` : `Download ${name}`}
      disabled={blocked}
      aria-disabled={held || undefined}
      aria-busy={held || undefined}
      onClick={onClick}
    >
      {spinning ? <ProgressRing value={value} label={name} /> : finished ? <CheckIcon className="text-success" /> : <DownloadIcon />}
    </Button>
  );
}

function FileThumb({ token, file, password }: { token: string; file: PublicFile; password: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const image = previewKind(file.mime, file.size) === "image";

  useEffect(() => {
    if (!image) return;
    let url = "";
    let active = true;
    openDemoFile(token, file.id, { password, preview: true })
      .then((result) => {
        if (!active || "error" in result) return null;
        return result.blob;
      })
      .then((blob) => {
        if (!blob || !active) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, image, password, token]);

  if (src) {
    // Blob URLs are created in the browser, so the image optimizer cannot fetch them.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className="size-10 rounded-lg object-cover" />;

  }
  return (
    <span className="flex size-10 items-center justify-center rounded-lg bg-surface-2 text-muted-foreground">
      <FileIcon className="size-4" />
    </span>
  );
}

function Status({ state, now }: { state: Exclude<TransferView, { state: "ready" }>; now: number | null }) {
  const copy = {
    "not-found": {
      title: "This link does not exist",
      body: "Check the address, or ask the sender for a new one.",
    },
    expired: {
      title: "This transfer has expired",
      body: "The link is closed. Ask the sender to make a new one.",
    },
    failed: {
      title: "This transfer did not finish",
      body: "The upload failed before the files were ready.",
    },
    uploading: {
      title: "Still uploading",
      body: "The sender has not finished this transfer yet.",
    },
    cancelled: {
      title: "This transfer was cancelled",
      body: "The sender closed this link.",
    },
  }[state.state];

  return (
    <div className="flex flex-col gap-3 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">{copy.title}</h1>
      <p className="text-sm text-muted-foreground">{copy.body}</p>
      {state.state === "expired" ? (
        <ExpiryMeter expiresAt={state.expiresAt} now={now} closed className="mt-1" />
      ) : null}
      <Button variant="outline" className="mt-2 w-fit" asChild>
        <Link href="/">New transfer</Link>
      </Button>
    </div>
  );
}

async function loadFile(token: string, file: PublicFile, password: string): Promise<Prepared> {
  const result = await openDemoFile(token, file.id, { password, preview: false });
  if ("error" in result && result.error) return { error: result.error };
  if (!("blob" in result) || !result.blob) return { error: "Could not download that file." };
  return { save: () => downloadBlob(result.blob, file.name) };
}

async function loadArchive(token: string, title: string, password: string): Promise<Prepared> {
  const result = await openDemoArchive(token, password);
  if ("error" in result && result.error) return { error: result.error };
  if (!("blob" in result) || !result.blob) return { error: "Could not download that file." };
  const name = result.name || `${title || "transfer"}.zip`;
  return { save: () => downloadBlob(result.blob, name) };
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
