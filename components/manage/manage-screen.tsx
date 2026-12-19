"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { LinkReady } from "@/components/transfer/link-ready";
import { Button } from "@/components/ui/button";
import { uploadTransferFile } from "@/lib/client/upload";
import { loadManage, patchTransfer } from "@/lib/demo/store";
import { formatBytes } from "@/lib/transfers/format";
import type { PublicTransfer } from "@/lib/transfers/types";

export function ManageScreen({ manageToken }: { manageToken: string }) {
  const router = useRouter();
  const [transfer, setTransfer] = useState<PublicTransfer | null>(null);
  const [missing, setMissing] = useState(false);
  const [replacing, setReplacing] = useState(false);

  function load() {
    const data = loadManage(manageToken);
    if (!data) {
      setMissing(true);
      return;
    }
    setMissing(false);
    setTransfer(data.transfer);
  }

  useEffect(() => {
    const handle = window.setTimeout(() => {
      load();
    }, 0);
    return () => window.clearTimeout(handle);
    // load only depends on the token above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manageToken]);

  if (missing) {
    return (
      <main id="main" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-4 outline-none">
        <h1 className="text-2xl font-semibold">This link does not exist</h1>
        <p className="text-sm text-muted-foreground">The sender link may have been opened on another browser.</p>
        <Button variant="outline" className="w-fit" asChild>
          <Link href="/">New transfer</Link>
        </Button>
      </main>
    );
  }

  if (!transfer) {
    return (
      <main id="main" tabIndex={-1} className="px-4 py-10 text-sm text-muted-foreground outline-none">
        Loading transfer
      </main>
    );
  }

  return (
    <main id="main" tabIndex={-1} className="mx-auto w-full max-w-xl px-4 py-6 outline-none">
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
            patchTransfer(transfer.token, manageToken, {
              action: "file",
              fileId,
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
            patchTransfer(transfer.token, manageToken, {
              action: "file",
              fileId,
              status: "ready",
              storageKey: key,
              bytesUploaded: file.size,
              error: null,
            });
            toast.success(`${file.name} replaced · ${formatBytes(file.size)}`);
            load();
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not replace that file.");
          } finally {
            setReplacing(false);
          }
        }}
      />
    </main>
  );
}
