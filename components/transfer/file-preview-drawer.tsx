"use client";

import { ChevronLeftIcon, ChevronRightIcon, FileIcon, XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useCallback, useEffect, useRef, useState } from "react";

import { PdfPreview } from "@/components/receive/pdf-preview";
import { VideoPreview } from "@/components/receive/video-preview";
import { FileThumb } from "@/components/transfer/file-thumb";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/transfers/format";
import { localPreviewKind } from "@/lib/transfers/local-preview";

export type PreviewFile = {
  id: string;
  name: string;
  size: number;
  file: File;
};

export function FilePreviewDrawer({
  files,
  openId,
  onOpenId,
}: {
  files: PreviewFile[];
  openId: string | null;
  onOpenId: (id: string | null) => void;
}) {
  const index = files.findIndex((file) => file.id === openId);
  const current = index >= 0 ? files[index] : null;
  const open = current !== null;
  const lastId = useRef<string | null>(null);

  const move = useCallback(
    (delta: number) => {
      if (index < 0 || files.length === 0) return;
      const next = files[(index + delta + files.length) % files.length];
      if (next) onOpenId(next.id);
    },
    [files, index, onOpenId],
  );

  useEffect(() => {
    if (openId) lastId.current = openId;
  }, [openId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "VIDEO" || target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        move(1);
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        move(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move, open]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => { if (!next) onOpenId(null); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="file-preview-overlay" />
        <DialogPrimitive.Content
          className="file-preview-panel"
          aria-describedby={current ? `preview-meta-${current.id}` : undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const id = lastId.current;
            if (!id) return;
            const rows = [...document.querySelectorAll<HTMLElement>(`[data-file-row="${CSS.escape(id)}"]`)];
            const visible = rows.find((row) => row.getClientRects().length > 0) ?? rows[0];
            visible?.focus();
          }}
        >
          {current ? (
            <>
              <div className="flex items-start gap-3 border-b px-4 py-3">
                <FileThumb file={current.file} name={current.name} />
                <div className="min-w-0 flex-1">
                  <DialogPrimitive.Title className="truncate text-sm font-medium">
                    {current.name}
                  </DialogPrimitive.Title>
                  <DialogPrimitive.Description id={`preview-meta-${current.id}`} className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    {formatBytes(current.size)}
                    {files.length > 1 ? ` · ${index + 1} of ${files.length}` : ""}
                  </DialogPrimitive.Description>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {files.length > 1 ? (
                    <>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label="Previous file" onClick={() => move(-1)}>
                        <ChevronLeftIcon />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label="Next file" onClick={() => move(1)}>
                        <ChevronRightIcon />
                      </Button>
                    </>
                  ) : null}
                  <DialogPrimitive.Close asChild>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Close preview">
                      <XIcon />
                    </Button>
                  </DialogPrimitive.Close>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-auto">
                <LocalPreview key={current.id} file={current.file} name={current.name} size={current.size} />
              </div>
            </>
          ) : (
            <>
              <DialogPrimitive.Title className="sr-only">File preview</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">Preview closed</DialogPrimitive.Description>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function LocalPreview({ file, name, size }: { file: File; name: string; size: number }) {
  const kind = localPreviewKind({ type: file.type, name, size });
  const [url, setUrl] = useState<string | null>(null);
  const [pdf, setPdf] = useState<Uint8Array | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">(kind ? "loading" : "ready");

  useEffect(() => {
    if (!kind) return;

    let active = true;
    let objectUrl = "";

    const fail = () => {
      if (active) setPhase("error");
    };

    if (kind === "pdf") {
      void file
        .arrayBuffer()
        .then((data) => {
          if (!active) return;
          const bytes = new Uint8Array(data);
          if (bytes.byteLength === 0) throw new Error("empty");
          setPdf(bytes);
          setPhase("ready");
        })
        .catch(fail);
    } else if (kind === "text") {
      void file
        .text()
        .then((value) => {
          if (!active) return;
          setText(value);
          setPhase("ready");
        })
        .catch(fail);
    } else {
      queueMicrotask(() => {
        if (!active) return;
        const typed = file.type ? file : new Blob([file], { type: kind === "video" ? "video/mp4" : "image/png" });
        objectUrl = URL.createObjectURL(typed);
        setUrl(objectUrl);
        setPhase("ready");
      });
    }

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, kind]);

  if (!kind) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl bg-surface-2 text-muted-foreground">
          <FileIcon className="size-5" />
        </span>
        <p className="text-sm text-muted-foreground">This file cannot be previewed here.</p>
      </div>
    );
  }

  if (phase === "loading") {
    return <p className="px-4 py-6 text-sm text-muted-foreground">Opening preview</p>;
  }

  if (phase === "error") {
    return <p className="px-4 py-6 text-sm text-muted-foreground">This preview cannot open.</p>;
  }

  if (kind === "image" && url) {
    return (
      <div className="flex min-h-[240px] items-center justify-center bg-surface-2 p-4">
        {/* Blob URLs stay in this browser, so a plain img is the right fit. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={`Preview of ${name}`} className="max-h-[min(72dvh,640px)] max-w-full object-contain" />
      </div>
    );
  }

  if (kind === "pdf" && pdf) {
    return <PdfPreview data={pdf} name={name} unavailable="This preview cannot open." />;
  }

  if (kind === "video" && url) {
    return <VideoPreview src={url} name={name} />;
  }

  if (kind === "text" && text !== null) {
    return (
      <pre className="overflow-auto px-4 py-4 font-mono text-xs leading-5 whitespace-pre-wrap text-foreground">
        {text || "This file is empty."}
      </pre>
    );
  }

  return <p className="px-4 py-6 text-sm text-muted-foreground">This preview cannot open.</p>;
}
