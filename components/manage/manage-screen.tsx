"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { LinkReady } from "@/components/transfer/link-ready";
import { Button } from "@/components/ui/button";
import { demoByManage, updateDemoFile } from "@/lib/client/demo";
import { uploadTransferFile } from "@/lib/client/upload";
import { formatBytes } from "@/lib/transfers/format";
import { MAX_FILE_BYTES } from "@/lib/transfers/limits";
import type { PublicTransfer } from "@/lib/transfers/types";

export function ManageScreen({ manageToken }: { manageToken: string }) {
  const router = useRouter();
  const [transfer, setTransfer] = useState<PublicTransfer | null>(null);
  const [missing, setMissing] = useState(false);
  const [replacing, setReplacing] = useState(false);

  function load() {
    const next = demoByManage(manageToken);
    if (!next) {
      setMissing(true);
      return;
    }
    setMissing(false);
    setTransfer(next);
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
          if (file.size > MAX_FILE_BYTES) {
            toast.error(`${file.name} is larger than ${formatBytes(MAX_FILE_BYTES)}.`);
            return;
          }
          setReplacing(true);
          try {
            updateDemoFile(transfer.token, manageToken, fileId, {
              name: file.name,
              size: file.size,
              mime: file.type || "application/octet-stream",
              status: "queued",
              bytesUploaded: 0,
              error: null,
            });
            const key = await uploadTransferFile({
              file,
              token: transfer.token,
              fileId,
              signal: new AbortController().signal,
              onProgress: () => undefined,
            });
            updateDemoFile(transfer.token, manageToken, fileId, {
              status: "ready",
              storageKey: key,
              bytesUploaded: file.size,
              error: null,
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
