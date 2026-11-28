import { extensionOf } from "@/lib/transfers/format";
import { manageMatches } from "@/lib/transfers/crypto";
import { getStore, toPublic, touch } from "@/lib/transfers/store";
import type { ServerFileStatus, Transfer, TransferFile } from "@/lib/transfers/types";

export async function requireManage(token: string, manageToken: string | null) {
  if (!manageToken) return null;
  const store = await getStore();
  const record = await store.getByToken(token);
  if (!record || !manageMatches(manageToken, record.manageTokenHash)) return null;
  return { store, record };
}

export function rollup(files: TransferFile[]): Transfer["status"] {
  if (files.length > 0 && files.every((file) => file.status === "ready")) return "ready";
  if (files.some((file) => file.status === "error")) return "failed";
  return "uploading";
}

export async function updateFile(
  token: string,
  manageToken: string | null,
  fileId: string,
  patch: Partial<Pick<TransferFile, "name" | "size" | "mime" | "relativePath" | "status" | "bytesUploaded" | "storageKey" | "error">>,
) {
  const found = await requireManage(token, manageToken);
  if (!found) return null;
  const files = found.record.transfer.files.map((file) => {
    if (file.id !== fileId) return file;
    const name = patch.name ?? file.name;
    const clean = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
    const next: TransferFile = {
      ...file,
      ...clean,
      name,
      extension: extensionOf(name),
    };
    return next;
  });
  if (!files.some((file) => file.id === fileId)) return null;
  const status = rollup(files);
  const transfer = touch(found.record.transfer, { files, status });
  await found.store.put({ ...found.record, transfer });
  return toPublic(transfer);
}

export async function setStatus(token: string, manageToken: string | null, status: Transfer["status"]) {
  const found = await requireManage(token, manageToken);
  if (!found) return null;
  const transfer = touch(found.record.transfer, { status });
  await found.store.put({ ...found.record, transfer });
  return toPublic(transfer);
}

export function isFileStatus(value: string): value is ServerFileStatus {
  return value === "queued" || value === "uploading" || value === "paused" || value === "ready" || value === "error";
}
