"use client";

import { CheckIcon, ChevronDownIcon, PauseIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatBytes, formatEta, regionShort } from "@/lib/transfers/format";
import type { RegionId } from "@/lib/transfers/types";
import { cn } from "@/lib/utils";

export type ProgressFile = {
  id: string;
  name: string;
  size: number;
  loaded: number;
  status: "queued" | "uploading" | "paused" | "done" | "error";
  error: string | null;
};

export function ProgressView({
  title,
  files,
  loaded,
  total,
  speed,
  average,
  region,
  paused,
  failed,
  onPause,
  onResume,
  onCancel,
  onRetry,
  onHide,
}: {
  title: string;
  files: ProgressFile[];
  loaded: number;
  total: number;
  speed: number;
  average: number;
  region: RegionId;
  paused: boolean;
  failed: boolean;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
  onRetry: () => void;
  onHide: () => void;
}) {
  const percent = total === 0 ? 0 : Math.min(100, Math.floor((loaded / total) * 100));
  const remaining = speed > 1 ? (total - loaded) / speed : Number.POSITIVE_INFINITY;

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-xl flex-col px-4 py-4 lg:min-h-0 lg:px-0 lg:py-2">
      <header className="flex items-center justify-between">
        <Button type="button" variant="ghost" size="icon" aria-label="Hide progress" onClick={onHide}>
          <ChevronDownIcon />
        </Button>
        <h1 className="text-base font-semibold">{failed ? "Upload failed" : paused ? "Paused" : "Uploading"}</h1>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={paused ? "Resume upload" : "Pause upload"}
          onClick={paused ? onResume : onPause}
          disabled={failed}
        >
          <PauseIcon />
        </Button>
      </header>
      <p className="mt-6 text-sm text-muted-foreground">{title}</p>
      <p className="mt-2 flex items-end gap-2" aria-live="polite">
        <span className="text-7xl leading-none font-semibold tracking-[-0.05em] tabular-nums">{percent}</span>
        <span className="mb-2 text-2xl text-muted-foreground">%</span>
      </p>
      <p className="mt-3 text-sm text-muted-foreground tabular-nums">
        {formatBytes(loaded)} of {formatBytes(total)} · {paused ? "paused" : formatEta(remaining)}
      </p>
      <SegmentBar value={percent} />
      <dl className="mt-4 grid grid-cols-3 gap-2">
        <Stat label="Speed" value={speed > 1 ? `${formatBytes(speed)}/s` : "—"} />
        <Stat label="Average" value={average > 1 ? `${formatBytes(average)}/s` : "—"} />
        <Stat label="Region" value={regionShort(region)} />
      </dl>
      <ul className="mt-4 flex flex-col gap-3 rounded-2xl border bg-card p-3">
        {files.map((file) => (
          <li key={file.id}>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                {file.status === "done" ? <CheckIcon className="size-4 shrink-0 text-success" /> : null}
                <span className="truncate">{file.name}</span>
              </span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                {file.status === "done" ? formatBytes(file.size) : `${formatBytes(file.loaded)} / ${formatBytes(file.size)}`}
              </span>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-track">
              <div
                className={cn("h-full rounded-full", file.status === "done" ? "bg-success" : "bg-primary")}
                style={{ width: `${file.size === 0 ? 0 : Math.min(100, (file.loaded / file.size) * 100)}%` }}
              />
            </div>
            {file.error ? <p className="mt-1 text-xs text-destructive">{file.error}</p> : null}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        Connection dropped? Upload resumes from the last chunk, not from zero.
      </p>
      <div className="mt-auto flex gap-2 pt-6">
        {failed ? (
          <Button type="button" className="h-11 flex-1" onClick={onRetry}>
            Retry
          </Button>
        ) : (
          <Button type="button" variant="outline" className="h-11 flex-1" onClick={paused ? onResume : onPause}>
            <PauseIcon data-icon="inline-start" />
            {paused ? "Resume" : "Pause"}
          </Button>
        )}
        <Button type="button" variant="outline" className="h-11 flex-1" onClick={onCancel}>
          <XIcon data-icon="inline-start" />
          Cancel
        </Button>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-card px-3 py-2">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-medium tabular-nums">{value}</dd>
    </div>
  );
}

function SegmentBar({ value }: { value: number }) {
  const segments = 42;
  const filled = Math.round((value / 100) * segments);
  return (
    <div
      className="mt-4 flex gap-[3px]"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-label="Upload progress"
    >
      {Array.from({ length: segments }, (_, index) => (
        <span key={index} className={cn("h-3 flex-1 rounded-[2px]", index < filled ? "bg-primary" : "bg-track")} />
      ))}
    </div>
  );
}
