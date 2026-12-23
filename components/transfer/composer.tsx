"use client";

import { XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useShellQuery } from "@/components/shell/app-shell";
import { CountedBytes } from "@/components/transfer/counted-bytes";
import { DeliveryPanel, type DeliveryOptions } from "@/components/transfer/delivery-panel";
import { DropZone } from "@/components/transfer/drop-zone";
import { FileTable, type FileRow, type RowStatus } from "@/components/transfer/file-table";
import { LinkReady } from "@/components/transfer/link-ready";
import { ProgressView, type ProgressFile } from "@/components/transfer/progress-view";
import { Button } from "@/components/ui/button";
import { showGooeyNotice } from "@/components/ui/gooey-notice";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { isAbort, uploadTransferFile } from "@/lib/client/upload";
import { readDraft, readWorkspace, rememberSent, writeDraft } from "@/lib/client/session";
import { createDemoTransfer, listTransfers, patchTransfer, viewTransfer } from "@/lib/demo/store";
import { submitLabel } from "@/lib/transfers/delivery";
import { daysLeft, formatBytes, formatClock, formatDay } from "@/lib/transfers/format";
import { MAX_FILE_BYTES } from "@/lib/transfers/limits";
import { createSamplePack } from "@/lib/transfers/sample-pack";
import type { ExpiryId, NotifyMode, PublicTransfer, RegionId } from "@/lib/transfers/types";
import { cn } from "@/lib/utils";

type LocalFile = {
  id: string;
  file: File;
  name: string;
  relativePath: string;
  status: RowStatus;
  bytesUploaded: number;
  error: string | null;
};

const initialOptions: DeliveryOptions = {
  from: "",
  title: "",
  message: "",
  recipients: [],
  delivery: "email",
  expiry: "7d",
  passwordEnabled: false,
  password: "",
  e2ee: false,
  downloadLimit: "",
  notify: "first",
  region: "eu-fra",
};

export function Composer() {
  const query = useShellQuery();
  const [options, setOptions] = useState<DeliveryOptions>(initialOptions);
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const maxBytes = MAX_FILE_BYTES;
  const [phase, setPhase] = useState<"compose" | "uploading" | "ready">("compose");
  const [showProgress, setShowProgress] = useState(false);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const [transfer, setTransfer] = useState<PublicTransfer | null>(null);
  const [manageToken, setManageToken] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [average, setAverage] = useState(0);
  const [recent, setRecent] = useState<PublicTransfer[]>([]);
  const [now, setNow] = useState<number | null>(null);
  const [rename, setRename] = useState<{ id: string; name: string } | null>(null);
  const addRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const replaceId = useRef<string | null>(null);
  const filesRef = useRef(files);
  const pausedRef = useRef(false);
  const cancelRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const maxRef = useRef(maxBytes);
  filesRef.current = files;
  maxRef.current = maxBytes;

  useEffect(() => {
    const draft = readDraft();
    const handle = window.setTimeout(() => {
      setNow(Date.now());
      if (draft) {
        setOptions((current) => ({
          ...current,
          ...draft,
          expiry: (draft.expiry as ExpiryId) || current.expiry,
          notify: (draft.notify as NotifyMode) || current.notify,
          region: (draft.region as RegionId) || current.region,
          recipients: draft.recipients ?? current.recipients,
        }));
      }
    }, 0);
    loadRecent(setRecent);
    return () => window.clearTimeout(handle);
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      writeDraft(options);
      setSavedAt(new Date());
    }, 400);
    return () => window.clearTimeout(handle);
  }, [options]);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const pasted = [...(event.clipboardData?.files ?? [])];
      if (pasted.length === 0 || phase !== "compose") return;
      event.preventDefault();
      addFiles(pasted);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

  function addFiles(incoming: File[]) {
    if (incoming.length === 0) return;
    const room = 100 - filesRef.current.length;
    const next = incoming.slice(0, room).map((file) => ({
      id: crypto.randomUUID().replace(/-/g, "").slice(0, 16),
      file,
      name: file.name,
      relativePath: relativeFolder(file),
      status: "scanning" as const,
      bytesUploaded: 0,
      error: null,
    }));
    if (incoming.length > room) toast.error("Lade keeps the first 100 files.");
    setFiles((current) => [...current, ...next]);
    window.setTimeout(() => {
      setFiles((current) => revalidate(current.map((file) => (file.status === "scanning" ? { ...file, status: "ready" } : file)), maxRef.current));
    }, 350);
  }

  function patchOptions(patch: Partial<DeliveryOptions>) {
    setOptions((current) => ({ ...current, ...patch }));
  }

  const blocked =
    files.some((file) => file.status !== "ready") ||
    files.length === 0 ||
    options.title.trim() === "" ||
    (options.passwordEnabled && options.password.length < 4) ||
    (options.delivery === "email" && (options.recipients.length === 0 || !options.from.includes("@")));

  async function send() {
    if (blocked || sending) return;
    setSending(true);
    try {
      const data = await createDemoTransfer({
        ...options,
        senderName: readWorkspace(),
        senderEmail: options.from,
        downloadLimit: options.downloadLimit ? Number(options.downloadLimit) : null,
        files: files.map((file) => ({
          name: file.name,
          size: file.file.size,
          mime: file.file.type,
          relativePath: file.relativePath,
        })),
      });
      if ("error" in data) {
        toast.error(data.error);
        return;
      }
      const created = data.transfer;
      const mapped = files.map((file, index) => ({
        ...file,
        id: created.files[index]?.id ?? file.id,
        status: "queued" as const,
        bytesUploaded: 0,
        error: null,
      }));
      setFiles(mapped);
      setTransfer(created);
      setManageToken(data.manageToken);
      setPhase("uploading");
      setShowProgress(true);
      setFailed(false);
      setPaused(false);
      pausedRef.current = false;
      cancelRef.current = false;
      rememberSent({ token: created.token, manageToken: data.manageToken, title: created.title });
      void runUpload(mapped, created.token, data.manageToken);
    } finally {
      setSending(false);
    }
  }

  async function runUpload(list: LocalFile[], token: string, secret: string) {
    const started = performance.now();
    let lastBytes = 0;
    let lastTime = started;
    const progress = new Map(list.map((file) => [file.id, 0]));

    const publish = (fileId: string, bytes: number) => {
      progress.set(fileId, bytes);
      const sum = [...progress.values()].reduce((total, value) => total + value, 0);
      const now = performance.now();
      const delta = (now - lastTime) / 1000;
      if (delta >= 0.35) {
        setSpeed(Math.max(0, (sum - lastBytes) / delta));
        lastBytes = sum;
        lastTime = now;
      }
      setAverage(sum / Math.max(0.001, (now - started) / 1000));
      setLoaded(sum);
      setFiles((current) => current.map((file) => (file.id === fileId ? { ...file, bytesUploaded: bytes } : file)));
    };

    for (const item of list) {
      if (cancelRef.current) return;
      const latest = () => filesRef.current.find((file) => file.id === item.id);
      if (latest()?.status === "done") continue;
      let finished = false;
      while (!finished && !cancelRef.current) {
        while (pausedRef.current && !cancelRef.current) await wait(120);
        if (cancelRef.current) return;
        const controller = new AbortController();
        abortRef.current = controller;
        setFiles((current) => current.map((file) => (file.id === item.id ? { ...file, status: "uploading", error: null } : file)));
        try {
          const key = await uploadTransferFile({
            file: item.file,
            token,
            fileId: item.id,
            signal: controller.signal,
            onProgress: (bytes) => publish(item.id, bytes),
          });
          patchFile(token, secret, {
            action: "file",
            fileId: item.id,
            status: "ready",
            storageKey: key,
            bytesUploaded: item.file.size,
            error: null,
          });
          publish(item.id, item.file.size);
          setFiles((current) => current.map((file) => (file.id === item.id ? { ...file, status: "done", bytesUploaded: item.file.size, error: null } : file)));
          finished = true;
        } catch (error) {
          if (isAbort(error) && pausedRef.current) {
            setFiles((current) => current.map((file) => (file.id === item.id ? { ...file, status: "paused" } : file)));
            continue;
          }
          if (cancelRef.current || isAbort(error)) return;
          const message = error instanceof Error ? error.message : "Upload failed.";
          setFiles((current) => current.map((file) => (file.id === item.id ? { ...file, status: "error", error: message } : file)));
          patchFile(token, secret, { action: "file", fileId: item.id, status: "error", error: message });
          setFailed(true);
          return;
        }
      }
    }
    const view = viewTransfer(token);
    if (view.state === "ready") {
      setTransfer(view.transfer);
      setPhase("ready");
      setShowProgress(false);
      loadRecent(setRecent);
      if (typeof view.transfer?.expiresAt === "string") {
        showGooeyNotice({ title: "Upload done", expiresAt: view.transfer.expiresAt });
      }
    }
  }

  function pause() {
    pausedRef.current = true;
    setPaused(true);
    abortRef.current?.abort();
  }

  function resume() {
    pausedRef.current = false;
    setPaused(false);
    setFailed(false);
  }

  async function cancel() {
    cancelRef.current = true;
    pausedRef.current = false;
    abortRef.current?.abort();
    if (transfer && manageToken) {
      patchFile(transfer.token, manageToken, { action: "status", status: "cancelled" });
    }
    setPhase("compose");
    setShowProgress(false);
    setFailed(false);
    setPaused(false);
    setLoaded(0);
    setFiles((current) => revalidate(current.map((file) => ({ ...file, status: "ready", bytesUploaded: 0, error: null })), maxRef.current));
  }

  function retry() {
    if (!transfer || !manageToken) return;
    setFailed(false);
    pausedRef.current = false;
    setPaused(false);
    void runUpload(filesRef.current, transfer.token, manageToken);
  }

  async function replaceReady(fileId: string, file: File) {
    if (!transfer || !manageToken) return;
    if (file.size <= 0) {
      toast.error("That file is empty.");
      return;
    }
    if (file.size > maxRef.current) {
      toast.error(`${file.name} is larger than ${formatBytes(maxRef.current)}.`);
      return;
    }
    patchFile(transfer.token, manageToken, {
      action: "file",
      fileId,
      name: file.name,
      size: file.size,
      mime: file.type || "application/octet-stream",
      status: "queued",
      bytesUploaded: 0,
      error: null,
    });
    setPhase("uploading");
    setShowProgress(true);
    setFailed(false);
    setLoaded(0);
    const local: LocalFile = {
      id: fileId,
      file,
      name: file.name,
      relativePath: "",
      status: "queued",
      bytesUploaded: 0,
      error: null,
    };
    setFiles([local]);
    void runUpload([local], transfer.token, manageToken);
  }

  const total = files.reduce((sum, file) => sum + Math.max(0, file.file.size), 0);
  const progressFiles: ProgressFile[] = files
    .map((file) => ({
      id: file.id,
      name: file.name,
      size: file.file.size,
      loaded: file.status === "done" ? file.file.size : file.bytesUploaded,
      status: file.status === "done" ? "done" as const : file.status === "error" ? "error" as const : file.status === "paused" ? "paused" as const : file.status === "uploading" ? "uploading" as const : "queued" as const,
      error: file.error,
    }))
    .sort((a, b) => rank(a.status) - rank(b.status));

  if (phase === "ready" && transfer) {
    return <LinkReady transfer={transfer} onClose={() => setPhase("compose")} onReplace={replaceReady} />;
  }

  if (phase === "uploading" && showProgress) {
    return (
      <ProgressView
        title={options.title}
        files={progressFiles}
        loaded={loaded}
        total={total}
        speed={speed}
        average={average}
        region={options.region}
        paused={paused}
        failed={failed}
        onPause={pause}
        onResume={resume}
        onCancel={cancel}
        onRetry={retry}
        onHide={() => setShowProgress(false)}
      />
    );
  }

  return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 pt-1 pb-28 lg:px-8 lg:pt-2 lg:pb-8">
      <div className="flex items-center justify-between lg:hidden">
        <Button type="button" variant="ghost" size="icon" aria-label="Clear draft" onClick={() => resetDraft(setFiles, setOptions)}>
          <XIcon />
        </Button>
        <h1 className="text-base font-semibold">New transfer</h1>
        <span className="text-xs text-muted-foreground">Draft</span>
      </div>
      <p className="text-xs text-muted-foreground lg:hidden">Demo. Files never leave this browser.</p>
      {phase === "uploading" ? (
        <button type="button" className="focus-ring rounded-xl border bg-card px-3 py-2 text-left text-sm" onClick={() => setShowProgress(true)}>
          <span className="font-medium">{failed ? "Upload failed" : paused ? "Upload paused" : "Uploading"}</span>
          <span className="mt-1 block text-xs text-muted-foreground">Open progress</span>
        </button>
      ) : null}
      <div className="hidden items-end justify-between gap-4 lg:flex">
        <div>
          <h1 className="text-[28px] leading-none font-semibold tracking-[-0.03em]">New transfer</h1>
          <p className="mt-2 text-sm text-muted-foreground">Demo. Files never leave this browser.</p>
        </div>
        <p className="text-xs text-muted-foreground">{savedAt ? `Draft saved ${formatClock(savedAt)}` : "Draft"}</p>
      </div>
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_332px] lg:items-stretch lg:gap-5">
        <div className="flex min-w-0 flex-col gap-3 lg:col-start-1 lg:row-start-1">
          <div className={cn(files.length > 0 && "hidden lg:block")}>
            <DropZone onFiles={addFiles} onSample={files.length === 0 ? () => addFiles(createSamplePack()) : undefined} />
          </div>
          {files.length === 0 ? (
            <p className="text-sm text-muted-foreground lg:hidden">Add files to start a transfer.</p>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase lg:hidden">Files · {files.length}</p>
              <FileTable
                rows={files.map(toRow)}
                onRename={(id) => {
                  const file = files.find((item) => item.id === id);
                  if (file) setRename({ id, name: file.name });
                }}
                onRemove={(id) => setFiles((current) => revalidate(current.filter((file) => file.id !== id), maxBytes))}
                onAdd={() => addRef.current?.click()}
                onAddFolder={() => openFolder(folderRef.current)}
              />
            </div>
          )}
          <RecentList transfers={recent} query={query} now={now} />
        </div>
        <DeliveryPanel options={options} onChange={patchOptions} onSubmit={send} disabled={blocked || phase === "uploading"} sending={sending} />
      </div>
      <div className="fixed inset-x-0 bottom-8 z-30 border-t bg-background px-4 py-3 lg:hidden">
        <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground tabular-nums">
          <span>{files.length} {files.length === 1 ? "file" : "files"}</span>
          <span>
            <CountedBytes bytes={total} />
          </span>
        </div>
        <Button type="button" className="relative z-30 h-11 w-full" disabled={blocked || phase === "uploading"} onClick={send}>
          {submitLabel(options.delivery)}
        </Button>
      </div>
      <input ref={addRef} type="file" multiple tabIndex={-1} aria-label="Add files" className="sr-only" onChange={(event) => { addFiles([...(event.target.files ?? [])]); event.target.value = ""; }} />
      <input ref={folderRef} type="file" multiple tabIndex={-1} aria-label="Add a folder" className="sr-only" onChange={(event) => { addFiles([...(event.target.files ?? [])]); event.target.value = ""; }} />
      <input
        ref={replaceRef}
        type="file"
        tabIndex={-1}
        aria-label="Replace file"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          const id = replaceId.current;
          event.target.value = "";
          if (!file || !id) return;
          setFiles((current) => {
            const next = current.map((item) =>
              item.id === id
                ? { ...item, file, name: file.name, relativePath: relativeFolder(file), status: "ready" as const, error: null, bytesUploaded: 0 }
                : item,
            );
            return revalidate(next, maxBytes);
          });
        }}
      />
      <Dialog open={rename !== null} onOpenChange={(open) => { if (!open) setRename(null); }}>
        <DialogContent>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!rename) return;
              const name = rename.name.trim();
              if (!name) return;
              setFiles((current) => revalidate(current.map((file) => (file.id === rename.id ? { ...file, name } : file)), maxBytes));
              setRename(null);
            }}
          >
          <DialogHeader>
            <DialogTitle>Rename file</DialogTitle>
            <DialogDescription>The name on the link changes. The file itself stays the same.</DialogDescription>
          </DialogHeader>
          <Input
            value={rename?.name ?? ""}
            aria-label="File name"
            onChange={(event) => setRename((current) => (current ? { ...current, name: event.target.value } : current))}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (!rename) return;
                replaceId.current = rename.id;
                setRename(null);
                replaceRef.current?.click();
              }}
            >
              Replace
            </Button>
            <Button type="submit">
              Save name
            </Button>
          </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RecentList({ transfers, query, now }: { transfers: PublicTransfer[]; query: string; now: number | null }) {
  const filtered = transfers.filter((transfer) => {
    const haystack = `${transfer.title} ${transfer.files.map((file) => file.name).join(" ")}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  });
  return (
    <section className="hidden rounded-2xl border bg-card lg:block">
      <div className="flex items-center justify-between px-4 py-3">
        <h2 className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">Recent</h2>
        <a href="/transfers" className="focus-ring rounded-sm text-xs font-medium text-primary-ink">
          View all
        </a>
      </div>
      {filtered.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-muted-foreground">No transfers yet. The ones you send will show up here.</p>
      ) : (
        <ul>
          {filtered.slice(0, 5).map((transfer) => (
            <li key={transfer.token} className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm">
              <a href={`/t#${transfer.token}`} className="focus-ring min-w-0 truncate rounded-sm font-medium">
                {transfer.title}
              </a>
              <span className="shrink-0 text-xs text-muted-foreground">{recentMeta(transfer, now)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function recentMeta(transfer: PublicTransfer, now: number | null) {
  if (now === null) return transfer.status;
  const expired = new Date(transfer.expiresAt).getTime() <= now || transfer.status === "expired";
  if (expired) return `Expired ${formatDay(transfer.expiresAt)}`;
  if (transfer.status === "failed") return "Failed";
  if (transfer.status === "uploading") return "Uploading";
  if (transfer.status === "cancelled") return "Cancelled";
  const left = daysLeft(transfer.expiresAt, now);
  if (left <= 2) return `Expires in ${left} ${left === 1 ? "day" : "days"}`;
  if (transfer.downloadLimit) return `${transfer.downloadCount} / ${transfer.downloadLimit} downloads`;
  if (transfer.downloadCount > 0) return `${transfer.downloadCount} downloads`;
  return "Ready";
}

function rank(status: ProgressFile["status"]) {
  if (status === "done") return 0;
  if (status === "uploading") return 2;
  return 1;
}

function toRow(file: LocalFile): FileRow {
  return {
    id: file.id,
    name: file.name,
    relativePath: file.relativePath,
    extension: extension(file.name),
    size: file.file.size,
    status: file.status,
    error: file.error,
    file: file.file,
  };
}

function extension(name: string) {
  const base = name.split("/").pop() ?? name;
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return "FILE";
  return base.slice(dot + 1).slice(0, 8).toUpperCase();
}

function relativeFolder(file: File) {
  const relative = file.webkitRelativePath;
  if (!relative.includes("/")) return "";
  return relative.slice(0, relative.lastIndexOf("/"));
}

function revalidate(list: LocalFile[], maxBytes: number) {
  return list.map((file) => {
    if (file.status === "uploading" || file.status === "queued" || file.status === "paused" || file.status === "done" || file.status === "error") {
      return file;
    }
    if (file.file.size <= 0) return { ...file, status: "empty" as const, error: "This file is empty." };
    if (file.file.size > maxBytes) return { ...file, status: "too-large" as const, error: `Larger than ${formatBytes(maxBytes)}.` };
    const key = `${file.relativePath}/${file.name}`.toLowerCase();
    const duplicates = list.filter((item) => `${item.relativePath}/${item.name}`.toLowerCase() === key).length;
    if (duplicates > 1) return { ...file, status: "duplicate" as const, error: "Another file has this name." };
    return { ...file, status: "ready" as const, error: null };
  });
}

function resetDraft(setFiles: (files: LocalFile[]) => void, setOptions: (options: DeliveryOptions) => void) {
  setFiles([]);
  setOptions(initialOptions);
  writeDraft(initialOptions);
}

function patchFile(token: string, secret: string, body: Parameters<typeof patchTransfer>[2]) {
  patchTransfer(token, secret, body);
}

function loadRecent(apply: (transfers: PublicTransfer[]) => void) {
  try {
    apply(listTransfers());
  } catch {
    apply([]);
  }
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function openFolder(input: HTMLInputElement | null) {
  if (!input) return;
  input.setAttribute("webkitdirectory", "");
  input.click();
}
