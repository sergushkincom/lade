"use client";

import { useEffect, useState } from "react";

import { PdfPreview } from "@/components/receive/pdf-preview";
import { VideoPreview } from "@/components/receive/video-preview";
import { previewKind } from "@/lib/transfers/preview";
import type { PublicFile } from "@/lib/transfers/types";

const FALLBACK = "Preview is not available. You can still download the file.";

export function FilePreview({
  token,
  file,
  password,
  passwordRequired,
}: {
  token: string;
  file: PublicFile;
  password: string;
  passwordRequired: boolean;
}) {
  const kind = previewKind(file.mime, file.size);
  const blocked =
    kind !== "pdf" && kind !== "video"
      ? "This file can only be downloaded."
      : passwordRequired && password.length === 0
        ? "Enter the password from the sender to preview this file."
        : null;
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState(FALLBACK);
  const [url, setUrl] = useState<string | null>(null);
  const [pdf, setPdf] = useState<Uint8Array | null>(null);

  useEffect(() => {
    if (blocked) return;

    let active = true;
    let objectUrl = "";
    const controller = new AbortController();
    const headers: Record<string, string> = {};
    if (password) headers["x-lade-password"] = password;

    fetch(`/api/transfers/${token}/files/${file.id}?preview=1`, { headers, signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          const data = (await response.json().catch(() => null)) as { message?: string } | null;
          throw new Error(data?.message || FALLBACK);
        }
        if (kind === "pdf") {
          const bytes = new Uint8Array(await response.arrayBuffer());
          if (!active) return;
          if (bytes.byteLength === 0) throw new Error(FALLBACK);
          setPdf(bytes);
          setUrl(null);
        } else {
          const blob = await response.blob();
          const typed = new Blob([blob], { type: file.mime || "video/mp4" });
          objectUrl = URL.createObjectURL(typed);
          if (!active) {
            URL.revokeObjectURL(objectUrl);
            return;
          }
          setUrl(objectUrl);
          setPdf(null);
        }
        if (active) setPhase("ready");
      })
      .catch((caught: unknown) => {
        if (!active || controller.signal.aborted) return;
        setPhase("error");
        setPdf(null);
        setUrl(null);
        setMessage(caught instanceof Error && caught.message ? caught.message : FALLBACK);
      });

    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [blocked, file.id, file.mime, file.size, kind, password, token]);

  if (blocked) {
    return <p className="px-3 py-4 text-sm text-muted-foreground">{blocked}</p>;
  }
  if (phase === "loading") {
    return <p className="px-3 py-4 text-sm text-muted-foreground">Opening preview</p>;
  }
  if (phase === "error" || (kind === "pdf" && !pdf) || (kind === "video" && !url)) {
    return <p className="px-3 py-4 text-sm text-muted-foreground">{message}</p>;
  }
  if (kind === "pdf" && pdf) return <PdfPreview data={pdf} name={file.name} />;
  if (kind === "video" && url) return <VideoPreview src={url} name={file.name} />;
  return <p className="px-3 py-4 text-sm text-muted-foreground">{message}</p>;
}
