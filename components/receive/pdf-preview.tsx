"use client";

import { useEffect, useRef, useState } from "react";

import { PDF_PREVIEW_PAGES } from "@/lib/transfers/preview";

const OPEN_ERROR = "This preview cannot open. You can still download the file.";

export function PdfPreview({
  data,
  name,
  unavailable = OPEN_ERROR,
}: {
  data: Uint8Array;
  name: string;
  unavailable?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const pages = host;

    let cancelled = false;
    let generation = 0;
    let task: { destroy: () => Promise<void> } | null = null;
    let lastWidth = 0;

    async function draw(width: number) {
      const current = ++generation;
      const previous = task;
      task = null;
      await previous?.destroy().catch(() => undefined);
      if (cancelled || current !== generation) return;

      const pdfjs = await import("pdfjs-dist");
      if (cancelled || current !== generation) return;
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";

      const loadingTask = pdfjs.getDocument({
        data: data.slice(0),
        isEvalSupported: false,
        standardFontDataUrl: "/pdfjs/standard_fonts/",
        cMapUrl: "/pdfjs/cmaps/",
        cMapPacked: true,
        useSystemFonts: true,
      });
      task = loadingTask;

      try {
        const doc = await loadingTask.promise;
        if (cancelled || current !== generation) return;
        const shown = Math.min(doc.numPages, PDF_PREVIEW_PAGES);
        setNote(
          doc.numPages > shown ? `First ${shown} pages. Download the file to read the rest.` : null,
        );
        pages.replaceChildren();
        const bits: string[] = [];
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        for (let number = 1; number <= shown; number += 1) {
          if (cancelled || current !== generation) return;
          const page = await doc.getPage(number);
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: (width * dpr) / base.width });
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          canvas.style.width = "100%";
          canvas.style.height = "auto";
          canvas.setAttribute("role", "img");
          canvas.setAttribute("aria-label", `${name}, page ${number}`);
          const context = canvas.getContext("2d");
          if (!context) continue;
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: context, viewport }).promise;
          const content = await page.getTextContent();
          bits.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
          const sheet = document.createElement("div");
          sheet.className = "overflow-hidden rounded-md bg-white";
          sheet.appendChild(canvas);
          pages.appendChild(sheet);
          if (number === 1) setReady(true);
        }
        if (!cancelled && current === generation) setText(bits.join("\n"));
      } catch (caught) {
        if (cancelled || current !== generation) return;
        if (caught instanceof Error && caught.name === "RenderingCancelledException") return;
        setError(unavailable);
      }
    }

    const observer = new ResizeObserver(() => {
      const next = Math.floor(pages.clientWidth);
      if (next < 32 || Math.abs(next - lastWidth) < 2) return;
      lastWidth = next;
      void draw(next);
    });
    observer.observe(pages);

    return () => {
      cancelled = true;
      generation += 1;
      observer.disconnect();
      void task?.destroy().catch(() => undefined);
    };
  }, [data, name, unavailable]);

  if (error) {
    return <p className="px-3 py-4 text-sm text-muted-foreground">{error}</p>;
  }

  return (
    <div>
      <div className="max-h-[52dvh] overflow-x-hidden overflow-y-auto bg-surface-2 p-2 md:max-h-[560px]">
        {ready ? null : <p className="px-1 py-2 text-sm text-muted-foreground">Opening preview</p>}
        <div ref={hostRef} className="flex w-full min-w-0 flex-col gap-2" />
      </div>
      {note ? <p className="px-3 py-2 text-xs text-muted-foreground">{note}</p> : null}
      <p className="sr-only">{text || `Preview of ${name}`}</p>
    </div>
  );
}
