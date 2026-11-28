"use client";

import { FileIcon, MoreHorizontalIcon, PlusIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatBytes } from "@/lib/transfers/format";
import { cn } from "@/lib/utils";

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
  onReplace,
  onRemove,
  onAdd,
  onAddFolder,
}: {
  rows: FileRow[];
  onRename: (id: string) => void;
  onReplace: (id: string) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
  onAddFolder: () => void;
}) {
  const total = rows.reduce((sum, row) => sum + Math.max(0, row.size), 0);

  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <div className="hidden lg:block">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-2 text-left font-medium">Name</th>
              <th className="w-16 px-2 py-2 text-left font-medium">Type</th>
              <th className="w-28 px-2 py-2 text-right font-medium">Size</th>
              <th className="w-28 px-2 py-2 text-left font-medium">Status</th>
              <th className="w-16 px-2 py-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-border">
                <td className="px-4 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted-foreground">
                      <FileIcon className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <button type="button" className="block max-w-full truncate text-left font-medium" onClick={() => onRename(row.id)}>
                        {row.name}
                      </button>
                      {row.relativePath ? (
                        <span className="block truncate text-xs text-muted-foreground">{row.relativePath}</span>
                      ) : null}
                      {row.error ? <span className="block text-xs text-destructive">{row.error}</span> : null}
                    </span>
                  </div>
                </td>
                <td className="px-2 py-2.5 font-mono text-xs text-muted-foreground">{row.extension}</td>
                <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums">{formatBytes(row.size)}</td>
                <td className="px-2 py-2.5">
                  <StatusLabel status={row.status} />
                </td>
                <td className="px-2 py-2.5">
                  <div className="flex justify-end">
                    <RowMenu row={row} onRename={onRename} onReplace={onReplace} onRemove={onRemove} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col gap-2 p-3 lg:hidden">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center gap-3 rounded-xl border bg-background px-3 py-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted-foreground">
              <FileIcon className="size-4" />
            </span>
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onRename(row.id)}>
              <span className="block truncate text-sm font-medium">{row.name}</span>
              <span className="block text-xs text-muted-foreground tabular-nums">{formatBytes(row.size)}</span>
              {row.error ? <span className="block text-xs text-destructive">{row.error}</span> : null}
            </button>
            <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${row.name}`} onClick={() => onRemove(row.id)}>
              <XIcon />
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3 border-t px-3 py-2">
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" className="text-primary" onClick={onAdd}>
            <PlusIcon data-icon="inline-start" />
            Add files
          </Button>
          <Button type="button" variant="ghost" className="text-primary lg:hidden" onClick={onAddFolder}>
            Folder
          </Button>
        </div>
        <p className="text-xs text-muted-foreground tabular-nums">
          {rows.length} {rows.length === 1 ? "file" : "files"} · {formatBytes(total)}
        </p>
      </div>
    </div>
  );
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

function RowMenu({
  row,
  onRename,
  onReplace,
  onRemove,
}: {
  row: FileRow;
  onRename: (id: string) => void;
  onReplace: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="flex items-center">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={`Actions for ${row.name}`}>
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => onRename(row.id)}>Rename</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onReplace(row.id)}>Replace</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onClick={() => onRemove(row.id)}>
              Remove
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${row.name}`} onClick={() => onRemove(row.id)}>
        <XIcon />
      </Button>
    </div>
  );
}
