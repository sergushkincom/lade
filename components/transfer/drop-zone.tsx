"use client";

import { UploadIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function DropZone({
  onFiles,
  onFolder,
}: {
  onFiles: (files: File[]) => void;
  onFolder: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-dashed bg-accent-soft px-4 py-4 transition-colors",
        over ? "border-primary" : "border-dash",
      )}
      onDragEnter={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        void readDrop(event.dataTransfer).then(onFiles);
      }}
    >
      <label htmlFor="lade-files" className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-card text-primary">
          <UploadIcon className="size-5" />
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
        onChange={(event) => {
          onFiles([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <input
        ref={folderRef}
        type="file"
        multiple
        className="sr-only"
        onChange={(event) => {
          onFolder([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <div className="flex shrink-0 gap-2">
        <Button type="button" variant="outline" className="bg-card" onClick={() => inputRef.current?.click()}>
          Browse
        </Button>
        <Button type="button" variant="ghost" className="hidden sm:inline-flex" onClick={() => openFolder(folderRef.current)}>
          Folder
        </Button>
      </div>
    </div>
  );
}

function openFolder(input: HTMLInputElement | null) {
  if (!input) return;
  input.setAttribute("webkitdirectory", "");
  input.setAttribute("directory", "");
  input.click();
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
