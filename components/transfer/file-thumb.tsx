"use client";

import { FileIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { renderPdfThumb } from "@/lib/client/pdf-thumb";
import { localPreviewKind } from "@/lib/transfers/local-preview";
import { cn } from "@/lib/utils";

export function FileThumb({
  file,
  name,
  className,
}: {
  file: File;
  name: string;
  className?: string;
}) {
  const kind = localPreviewKind(file);
  const [thumb, setThumb] = useState<{ file: File; src: string | null; failed: boolean }>({
    file,
    src: null,
    failed: false,
  });
  const src = thumb.file === file ? thumb.src : null;
  const failed = thumb.file === file ? thumb.failed : false;

  useEffect(() => {
    if (kind !== "image" && kind !== "pdf") return;

    let active = true;
    let objectUrl = "";

    const show = (blob: Blob) => {
      objectUrl = URL.createObjectURL(blob);
      if (!active) {
        URL.revokeObjectURL(objectUrl);
        return;
      }
      setThumb({ file, src: objectUrl, failed: false });
    };

    const fail = () => {
      if (active) setThumb({ file, src: null, failed: true });
    };

    if (kind === "image") {
      queueMicrotask(() => {
        if (active) show(file);
      });
    } else {
      void file
        .arrayBuffer()
        .then((data) => renderPdfThumb(data, 80))
        .then((blob) => {
          if (active) show(blob);
        })
        .catch(fail);
    }

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, kind]);

  const frame = cn(
    "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-2 text-muted-foreground",
    kind === "pdf" && "border border-border bg-white",
    className,
  );

  if (src && !failed) {
    return (
      <span className={frame}>
        {/* Blob URLs stay in this browser, so a plain img is the right fit. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          className={cn("size-full", kind === "pdf" ? "object-cover object-top" : "object-cover")}
          onError={() => setThumb({ file, src: null, failed: true })}
        />
      </span>
    );
  }

  return (
    <span className={frame} aria-hidden="true" title={name}>
      <FileIcon className="size-4" />
    </span>
  );
}
