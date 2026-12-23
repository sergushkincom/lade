"use client";

import { PencilIcon, PlusIcon, XIcon } from "lucide-react";
import { useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";

import { CountedBytes } from "@/components/transfer/counted-bytes";
import { FilePreviewDrawer } from "@/components/transfer/file-preview-drawer";
import { FileThumb } from "@/components/transfer/file-thumb";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/transfers/format";
import { cn } from "@/lib/utils";

const STAGGER_MS = 64;
const STAGGER_CAP = 10;

export type RowStatus =
  | "scanning"
  | "ready"
  | "too-large"
  | "empty"
  | "duplicate"
  | "queued"
  | "uploading"
  | "paused"
  | "error"
  | "done";

export type FileRow = {
  id: string;
  name: string;
  relativePath: string;
  extension: string;
  size: number;
  status: RowStatus;
  error: string | null;
  file: File;
};

const labels: Record<RowStatus, string> = {
  scanning: "Scanning",
  ready: "Ready",
  "too-large": "Too large",
  empty: "Empty",
  duplicate: "Rename",
  queued: "Queued",
  uploading: "Uploading",
  paused: "Paused",
  error: "Failed",
  done: "Done",
};

export function FileTable({
  rows,
  onRename,
  onRemove,
  onAdd,
  onAddFolder,
}: {
  rows: FileRow[];
  onRename: (id: string) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
  onAddFolder: () => void;
}) {
  const total = rows.reduce((sum, row) => sum + Math.max(0, row.size), 0);
  const entering = useEnteringRows(rows.map((row) => row.id));
  const [previewId, setPreviewId] = useState<string | null>(null);
  const openId = previewId && rows.some((row) => row.id === previewId) ? previewId : null;

  return (
    <div>
      <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
            <tr>
              <th scope="col" className="px-4 py-2 text-left font-medium">Name</th>
              <th scope="col" className="w-16 px-2 py-2 text-left font-medium">Type</th>
              <th scope="col" className="w-28 px-2 py-2 text-right font-medium">Size</th>
              <th scope="col" className="w-28 px-2 py-2 text-left font-medium">Status</th>
              <th scope="col" className="w-24 px-2 py-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const motion = enterMotion(entering.get(row.id));
              return (
                <tr
                  key={row.id}
                  data-file-row={row.id}
                  tabIndex={0}
                  aria-label={`Preview ${row.name}`}
                  className="file-row focus-ring cursor-pointer border-t border-border"
                  onClick={() => setPreviewId(row.id)}
                  onKeyDown={(event) => openFromKeyboard(event, () => setPreviewId(row.id))}
                >
                  <td className="px-4 py-2.5">
                    <div className={cn("min-w-0", motion.className)} style={motion.style}>
                      <div className="flex min-w-0 items-center gap-3">
                        <FileThumb file={row.file} name={row.name} />
                        <span className="min-w-0">
                          <span className="block max-w-full truncate font-medium">{row.name}</span>
                          {row.relativePath ? (
                            <span className="block truncate text-xs text-muted-foreground">{row.relativePath}</span>
                          ) : null}
                          {row.error ? <span className="block text-xs text-destructive">{row.error}</span> : null}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-2.5 font-mono text-xs text-muted-foreground">
                    <div className={motion.className} style={motion.style}>
                      {row.extension}
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums">
                    <div className={motion.className} style={motion.style}>
                      {formatBytes(row.size)}
                    </div>
                  </td>
                  <td className="px-2 py-2.5">
                    <div className={motion.className} style={motion.style}>
                      <StatusLabel status={row.status} />
                    </div>
                  </td>
                  <td className="px-2 py-2.5">
                    <div className={cn("flex justify-end gap-0.5", motion.className)} style={motion.style}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Rename ${row.name}`}
                        onClick={(event) => {
                          stopRow(event);
                          onRename(row.id);
                        }}
                      >
                        <PencilIcon />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${row.name}`}
                        onClick={(event) => {
                          stopRow(event);
                          onRemove(row.id);
                        }}
                      >
                        <XIcon />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="flex items-center justify-between gap-3 border-t px-3 py-2">
          <Button type="button" variant="ghost" className="text-primary-ink" onClick={onAdd}>
            <PlusIcon data-icon="inline-start" />
            Add files
          </Button>
          <p className="text-xs text-muted-foreground tabular-nums">
            {rows.length} {rows.length === 1 ? "file" : "files"} · <CountedBytes bytes={total} />
          </p>
        </div>
      </div>
      <ul className="flex flex-col gap-2 lg:hidden">
        {rows.map((row) => {
          const motion = enterMotion(entering.get(row.id));
          return (
            <li
              key={row.id}
              data-file-row={row.id}
              tabIndex={0}
              aria-label={`Preview ${row.name}`}
              className={cn("file-row focus-ring flex cursor-pointer items-center gap-3 rounded-xl border bg-card px-3 py-2.5", motion.className)}
              style={motion.style}
              onClick={() => setPreviewId(row.id)}
              onKeyDown={(event) => openFromKeyboard(event, () => setPreviewId(row.id))}
            >
              <FileThumb file={row.file} name={row.name} className="size-10" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{row.name}</span>
                <span className="block text-xs text-muted-foreground tabular-nums">{formatBytes(row.size)}</span>
                {row.error ? <span className="block text-xs text-destructive">{row.error}</span> : null}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Rename ${row.name}`}
                onClick={(event) => {
                  stopRow(event);
                  onRename(row.id);
                }}
              >
                <PencilIcon />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove ${row.name}`}
                onClick={(event) => {
                  stopRow(event);
                  onRemove(row.id);
                }}
              >
                <XIcon />
              </Button>
            </li>
          );
        })}
      </ul>
      <div className="pt-1 lg:hidden">
        <Button type="button" variant="ghost" className="px-0 text-primary-ink" onClick={onAdd}>
          <PlusIcon data-icon="inline-start" />
          Add files or a folder
        </Button>
        <button type="button" className="sr-only" onClick={onAddFolder}>
          Add a folder
        </button>
      </div>
      <FilePreviewDrawer
        files={rows.map((row) => ({ id: row.id, name: row.name, size: row.size, file: row.file }))}
        openId={openId}
        onOpenId={setPreviewId}
      />
    </div>
  );
}

function stopRow(event: MouseEvent<HTMLButtonElement>) {
  event.stopPropagation();
}

function openFromKeyboard(event: KeyboardEvent<HTMLElement>, open: () => void) {
  if (event.key !== "Enter" && event.key !== " ") return;
  if (event.target !== event.currentTarget) return;
  event.preventDefault();
  open();
}

function useEnteringRows(ids: string[]) {
  const signature = ids.join("\0");
  const [entrance, setEntrance] = useState<{ signature: string; indexes: Map<string, number> }>(() => ({
    signature: "",
    indexes: new Map(),
  }));

  let indexes = entrance.indexes;
  if (entrance.signature !== signature) {
    const previous = new Set(entrance.signature.length === 0 ? [] : entrance.signature.split("\0"));
    const next = new Map<string, number>();
    let index = 0;
    for (const id of ids) {
      if (!previous.has(id)) {
        next.set(id, index);
        index += 1;
      }
    }
    indexes = next;
    setEntrance({ signature, indexes: next });
  }

  return indexes;
}

function enterMotion(index: number | undefined): { className?: string; style?: CSSProperties } {
  if (index === undefined) return {};
  const delay = Math.min(index, STAGGER_CAP) * STAGGER_MS;
  return {
    className: "file-row-enter",
    style: { "--enter-delay": `${delay}ms` } as CSSProperties,
  };
}

function StatusLabel({ status }: { status: RowStatus }) {
  const bad = status === "too-large" || status === "empty" || status === "duplicate" || status === "error";
  const good = status === "ready" || status === "done";
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs", bad && "text-destructive")}>
      <span
        className={cn(
          "size-1.5 rounded-full",
          good && "bg-success",
          bad && "bg-destructive",
          !good && !bad && "bg-muted-foreground",
        )}
      />
      {labels[status]}
    </span>
  );
}
