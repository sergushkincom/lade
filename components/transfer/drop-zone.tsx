"use client";

import { UploadIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";

export function DropZone({
  onFiles,
  onSample,
}: {
  onFiles: (files: File[]) => void;
  onSample?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <div
      className="drop-zone flex flex-col gap-3 rounded-2xl border border-dashed px-4 py-4 focus-within:ring-3 focus-within:ring-ring"
      data-over={over ? "true" : "false"}
      onDragEnter={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
        setOver(true);
      }}
      onDragLeave={(event) => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) return;
        setOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        void readDrop(event.dataTransfer).then(onFiles);
      }}
    >
      <div className="flex items-center gap-3">
        <label htmlFor="lade-files" className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
          <span className="drop-zone-icon flex size-11 shrink-0 items-center justify-center rounded-xl bg-card text-primary">
            <UploadIcon className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-medium">Drop files or folders</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              Folders keep their structure. Paste from clipboard works too.
            </span>
          </span>
        </label>
        <input
          id="lade-files"
          ref={inputRef}
          type="file"
          multiple
          className="sr-only"
          aria-label="Choose files or folders"
          onChange={(event) => {
            onFiles([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
        <Button type="button" variant="outline" className="shrink-0 bg-card" onClick={() => inputRef.current?.click()}>
          Browse
        </Button>
      </div>
      {onSample ? (
        <button
          type="button"
          className="sample-pack -mx-1 inline-flex min-h-11 items-center self-start rounded-md px-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none lg:min-h-8"
          onClick={onSample}
        >
          Try with sample pack
        </button>
      ) : null}
    </div>
  );
}

async function readDrop(data: DataTransfer) {
  const entries = [...data.items]
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => Boolean(entry));
  if (entries.length === 0) return [...data.files];
  const files: File[] = [];
  for (const entry of entries) files.push(...(await readEntry(entry)));
  return files;
}

async function readEntry(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) => {
      (entry as FileSystemFileEntry).file(resolve, reject);
    });
    return [file];
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  const children: FileSystemEntry[] = [];
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (batch.length === 0) break;
    children.push(...batch);
  }
  const files: File[] = [];
  for (const child of children) files.push(...(await readEntry(child)));
  return files;
}
