"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { LinkReady } from "@/components/transfer/link-ready";
import { Button } from "@/components/ui/button";
import { uploadTransferFile } from "@/lib/client/upload";
import { formatBytes } from "@/lib/transfers/format";
import type { PublicTransfer, UploadMode } from "@/lib/transfers/types";

export function ManageScreen({ manageToken }: { manageToken: string }) {
  const router = useRouter();
  const [transfer, setTransfer] = useState<PublicTransfer | null>(null);
  const [mode, setMode] = useState<UploadMode>("local");
  const [missing, setMissing] = useState(false);
  const [replacing, setReplacing] = useState(false);

  function load() {
    return fetch(`/api/manage/${manageToken}`)
      .then(async (response) => {
        if (!response.ok) {
          setMissing(true);
          return;
        }
        const data = (await response.json()) as { transfer: PublicTransfer; upload: { mode: UploadMode } };
        setTransfer(data.transfer);
        setMode(data.upload.mode);
      })
      .catch(() => setMissing(true));
  }

  useEffect(() => {
    const handle = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(handle);
    // load is recreated each render and only depends on the token above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manageToken]);

  if (missing) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-4">
        <h1 className="text-2xl font-semibold">This link does not exist</h1>
        <p className="text-sm text-muted-foreground">The sender link may have been opened on another browser.</p>
        <Button variant="outline" className="w-fit" asChild>
          <Link href="/">New transfer</Link>
        </Button>
      </div>
    );
  }

  if (!transfer) return <p className="px-4 py-10 text-sm text-muted-foreground">Loading transfer</p>;

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-6">
      {replacing ? <p className="mb-3 text-sm text-muted-foreground">Replacing the file. The public link stays the same.</p> : null}
      <LinkReady
        transfer={transfer}
        onClose={() => router.push("/")}
        onReplace={async (fileId, file) => {
          if (file.size <= 0) {
            toast.error("That file is empty.");
            return;
          }
          setReplacing(true);
          try {
            await fetch(`/api/transfers/${transfer.token}`, {
              method: "PATCH",
              headers: { "content-type": "application/json", "x-lade-manage": manageToken },
              body: JSON.stringify({
                action: "file",
                fileId,
                name: file.name,
                size: file.size,
                mime: file.type || "application/octet-stream",
                status: "queued",
                bytesUploaded: 0,
                error: null,
              }),
            });
            const key = await uploadTransferFile({
              file,
              token: transfer.token,
              manageToken,
              fileId,
              mode,
              signal: new AbortController().signal,
              onProgress: () => undefined,
            });
            await fetch(`/api/transfers/${transfer.token}`, {
              method: "PATCH",
              headers: { "content-type": "application/json", "x-lade-manage": manageToken },
              body: JSON.stringify({
                action: "file",
                fileId,
                status: "ready",
                storageKey: key,
                bytesUploaded: file.size,
                error: null,
              }),
            });
            toast.success(`${file.name} replaced · ${formatBytes(file.size)}`);
            await load();
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not replace that file.");
          } finally {
            setReplacing(false);
          }
        }}
      />
    </div>
  );
}
