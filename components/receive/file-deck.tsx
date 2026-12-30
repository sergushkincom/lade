"use client";

// Swipe-stack behavior adapted from Kibo UI Deck (MIT).
// https://github.com/shadcnblocks/kibo
// This version uses pointer events and CSS, without Motion.

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  FileArchiveIcon,
  FileCodeIcon,
  FileIcon,
  FileImageIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FileVideoCameraIcon,
} from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";

import { Button } from "@/components/ui/button";
import { renderPdfPage } from "@/lib/client/pdf-thumb";
import { openDemoFile } from "@/lib/demo/store";
import { fileGlyph } from "@/lib/transfers/file-glyph";
import { extensionOf, formatBytes } from "@/lib/transfers/format";
import { previewKind } from "@/lib/transfers/preview";
import type { PublicFile } from "@/lib/transfers/types";
import { cn } from "@/lib/utils";

const STACK = 3;
const SWIPE_PX = 72;
const SWIPE_VELOCITY = 0.55;
const FLY_MS = 320;

const GLYPH_ICON = {
  image: FileImageIcon,
  pdf: FileTextIcon,
  video: FileVideoCameraIcon,
  archive: FileArchiveIcon,
  code: FileCodeIcon,
  sheet: FileSpreadsheetIcon,
  text: FileTextIcon,
  file: FileIcon,
} as const;

type Leave = "left" | "right" | null;
type PreviewKind = "image" | "pdf" | "video";
type PreviewMap = Record<string, { kind: PreviewKind; src: string }>;

export function FileDeck({
  token,
  files,
  passwordRequired,
  currentId,
  onCurrentChange,
}: {
  token: string;
  files: PublicFile[];
  passwordRequired: boolean;
  currentId: string | null;
  onCurrentChange: (id: string) => void;
}) {
  const labelId = useId();
  const drag = useRef({
    pointer: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastT: 0,
    dx: 0,
    axis: "" as "" | "x" | "y",
  });
  const [index, setIndex] = useState(0);
  const [leave, setLeave] = useState<Leave>(null);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const reduced = usePrefersReducedMotion();
  const count = files.length;
  const safeIndex = Math.min(index, Math.max(0, count - 1));
  const current = files[safeIndex] ?? null;
  const previews = useDeckPreviews(token, files, passwordRequired, safeIndex);

  useEffect(() => {
    if (!current) return;
    if (currentId !== current.id) onCurrentChange(current.id);
  }, [current, currentId, onCurrentChange]);

  if (!current || count === 0) return null;

  const visible = files.slice(safeIndex, safeIndex + STACK);
  const canPrev = safeIndex > 0;
  const canNext = safeIndex < count - 1;

  function go(direction: "left" | "right") {
    if (leave) return;
    const next = direction === "left" ? safeIndex + 1 : safeIndex - 1;
    if (next < 0 || next >= count) {
      setDragX(0);
      setDragging(false);
      return;
    }
    if (reduced) {
      setIndex(next);
      setDragX(0);
      setDragging(false);
      return;
    }
    setLeave(direction);
    setDragging(false);
    window.setTimeout(() => {
      setIndex(next);
      setLeave(null);
      setDragX(0);
    }, FLY_MS);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (count < 2 || leave) return;
    if (event.button !== 0) return;
    drag.current = {
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastT: event.timeStamp,
      dx: 0,
      axis: "",
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (state.pointer !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      state.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (state.axis === "x") setDragging(true);
    }
    if (state.axis !== "x") return;
    event.preventDefault();
    state.dx = dx;
    state.lastX = event.clientX;
    state.lastT = event.timeStamp;
    setDragX(dx);
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (state.pointer !== event.pointerId) return;
    const dx = state.dx;
    const dt = Math.max(1, event.timeStamp - state.lastT);
    const velocity = (event.clientX - state.lastX) / dt;
    const axis = state.axis;
    drag.current.pointer = -1;
    drag.current.axis = "";
    setDragging(false);
    if (axis !== "x") {
      setDragX(0);
      return;
    }
    if ((dx <= -SWIPE_PX || velocity <= -SWIPE_VELOCITY) && canNext) {
      go("left");
      return;
    }
    if ((dx >= SWIPE_PX || velocity >= SWIPE_VELOCITY) && canPrev) {
      go("right");
      return;
    }
    setDragX(0);
  }

  return (
    <section className="file-deck" aria-labelledby={labelId}>
      <h2 id={labelId} className="sr-only">
        Shared files
      </h2>
      <div
        className="file-deck-stage"
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label={`${current.name}, ${safeIndex + 1} of ${count}`}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            go("left");
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            go("right");
          }
        }}
      >
        {visible
          .map((file, depth) => ({ file, depth }))
          .reverse()
          .map(({ file, depth }) => {
            const top = depth === 0;
            const fan = fanFor(depth, visible.length);
            const dragRotate = reduced ? 0 : dragX / 18;
            const preview = previews[file.id] ?? null;
            const style = top
              ? {
                  zIndex: STACK + 1,
                  transform: leave
                    ? undefined
                    : `translate3d(calc(-50% + ${dragX}px), 0, 0) rotate(${dragRotate}deg)`,
                }
              : {
                  zIndex: STACK - depth,
                  ["--fan-x" as string]: `${fan.x}px`,
                  ["--fan-y" as string]: `${fan.y}px`,
                  ["--fan-r" as string]: `${fan.r}deg`,
                  ["--fan-s" as string]: String(fan.s),
                };
            return (
              <article
                key={file.id}
                className={cn("file-deck-card", top && "file-deck-card-top")}
                data-depth={depth}
                data-top={top ? "true" : "false"}
                data-dragging={top && dragging ? "true" : "false"}
                data-leaving={top && leave ? leave : undefined}
                data-promote={depth === 1 && (leave === "left" || (dragging && dragX < 0)) ? "true" : "false"}
                style={style}
                aria-hidden={top ? undefined : true}
                onPointerDown={top ? onPointerDown : undefined}
                onPointerMove={top ? onPointerMove : undefined}
                onPointerUp={top ? onPointerUp : undefined}
                onPointerCancel={top ? onPointerUp : undefined}
              >
                <DeckFace file={file} preview={preview} showCaption={top} />
              </article>
            );
          })}
      </div>
      <div className="file-deck-bar">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Previous file"
          disabled={!canPrev || Boolean(leave)}
          onClick={() => go("right")}
        >
          <ChevronLeftIcon />
        </Button>
        <p className="min-w-0 flex-1 text-center text-xs text-muted-foreground">
          {count > 1 ? `Swipe the top card · ${safeIndex + 1} of ${count}` : current.name}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Next file"
          disabled={!canNext || Boolean(leave)}
          onClick={() => go("left")}
        >
          <ChevronRightIcon />
        </Button>
      </div>
      <p className="sr-only" aria-live="polite">
        {current.name}, {formatBytes(current.size)}
      </p>
    </section>
  );
}

function DeckFace({
  file,
  preview,
  showCaption,
}: {
  file: PublicFile;
  preview: { kind: PreviewKind; src: string } | null;
  showCaption: boolean;
}) {
  const glyph = fileGlyph(file.mime, file.name);
  const Icon = GLYPH_ICON[glyph];
  const ext = extensionOf(file.name);

  return (
    <>
      <div className="file-deck-preview" data-kind={preview ? preview.kind : "icon"}>
        {preview ? (
          // Blob URLs stay in this browser, so a plain img is the right fit.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview.src}
            alt=""
            draggable={false}
            className={preview.kind === "pdf" ? "file-deck-page" : "file-deck-media"}
          />
        ) : (
          <span className="file-deck-glyph" data-glyph={glyph}>
            <Icon className="size-8" aria-hidden="true" />
            <span className="font-mono text-[11px] tracking-[0.08em]">{ext}</span>
          </span>
        )}
      </div>
      {showCaption ? (
        <div className="file-deck-caption">
          <p className="truncate text-sm font-medium">{file.name}</p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {ext} · {formatBytes(file.size)}
          </p>
        </div>
      ) : null}
    </>
  );
}

function useDeckPreviews(token: string, files: PublicFile[], passwordRequired: boolean, index: number) {
  const [previews, setPreviews] = useState<PreviewMap>({});
  const cacheRef = useRef<PreviewMap>({});
  const pendingRef = useRef(new Set<string>());

  useEffect(() => {
    cacheRef.current = previews;
  }, [previews]);

  useEffect(() => {
    return () => {
      for (const item of Object.values(cacheRef.current)) URL.revokeObjectURL(item.src);
    };
  }, []);

  useEffect(() => {
    if (passwordRequired) return;
    let alive = true;
    const pending = pendingRef.current;
    const nearby = files.slice(Math.max(0, index - 1), index + STACK);
    const needed = files.length <= 12 ? files : nearby;

    for (const file of needed) {
      const kind = previewKind(file.mime, file.size);
      if (!kind || cacheRef.current[file.id] || pending.has(file.id)) continue;
      pending.add(file.id);
      void loadPreview(token, file, kind)
        .then((blob) => {
          pending.delete(file.id);
          if (!blob || cacheRef.current[file.id]) return;
          const src = URL.createObjectURL(blob);
          if (!alive) {
            URL.revokeObjectURL(src);
            return;
          }
          const next = { ...cacheRef.current, [file.id]: { kind, src } };
          cacheRef.current = next;
          setPreviews(next);
        })
        .catch(() => {
          pending.delete(file.id);
        });
    }

    return () => {
      alive = false;
      pending.clear();
    };
  }, [files, index, passwordRequired, token]);

  return passwordRequired ? {} : previews;
}

async function loadPreview(token: string, file: PublicFile, kind: PreviewKind) {
  const result = await openDemoFile(token, file.id, { password: "", preview: true });
  if ("error" in result) return null;
  if (kind === "image") return result.blob;
  if (kind === "pdf") return renderPdfPage(await result.blob.arrayBuffer(), 720);
  return videoPoster(result.blob);
}

async function videoPoster(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("Could not read that video."));
    });
    if (video.videoWidth < 2 || video.videoHeight < 2) return null;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((next) => resolve(next), "image/jpeg", 0.86);
    });
  } catch {
    return null;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

function fanFor(depth: number, visible: number) {
  if (depth === 0 || visible < 2) return { x: 0, y: 0, r: 0, s: 1 };
  if (depth === 1) return { x: -16, y: 10, r: -8, s: 0.95 };
  return { x: 18, y: 16, r: 9, s: 0.91 };
}

function subscribeMotion(listener: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribeMotion, reducedMotion, () => false);
}
