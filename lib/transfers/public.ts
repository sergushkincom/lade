import type { PublicFile, PublicTransfer, Transfer, TransferFile, TransferView } from "@/lib/transfers/types";

export function toPublic(transfer: Transfer): PublicTransfer {
  return {
    token: transfer.token,
    title: transfer.title,
    message: transfer.message,
    senderName: transfer.senderName,
    senderEmail: transfer.senderEmail,
    recipients: transfer.recipients,
    delivery: transfer.delivery,
    expiresAt: transfer.expiresAt,
    passwordEnabled: transfer.passwordEnabled,
    passwordRequired: transfer.passwordEnabled,
    downloadLimit: transfer.downloadLimit,
    downloadCount: transfer.downloadCount,
    notify: transfer.notify,
    e2ee: transfer.e2ee,
    region: transfer.region,
    status: transfer.status,
    files: transfer.files.map((file) => toPublicFile(file)),
    createdAt: transfer.createdAt,
    updatedAt: transfer.updatedAt,
  };
}

export function toPublicFile(file: TransferFile): PublicFile {
  return {
    id: file.id,
    name: file.name,
    size: file.size,
    mime: file.mime,
    extension: file.extension,
    relativePath: file.relativePath,
    status: file.status,
    bytesUploaded: file.bytesUploaded,
    error: file.error,
  };
}

export function touch(transfer: Transfer, patch: Partial<Transfer>): Transfer {
  return { ...transfer, ...patch, updatedAt: new Date().toISOString() };
}

export function viewOf(record: { transfer: Transfer } | null, now = Date.now()): TransferView {
  if (!record) return { state: "not-found" };
  const transfer = record.transfer;
  if (transfer.status === "cancelled") {
    return { state: "cancelled", title: transfer.title };
  }
  if (transfer.status === "failed") {
    return { state: "failed", title: transfer.title };
  }
  if (transfer.status !== "ready" && transfer.status !== "expired") {
    return { state: "uploading", title: transfer.title };
  }
  if (transfer.status === "expired" || new Date(transfer.expiresAt).getTime() <= now) {
    return { state: "expired", title: transfer.title, expiresAt: transfer.expiresAt };
  }
  return { state: "ready", transfer: toPublic(transfer) };
}

export function rollup(files: TransferFile[]): Transfer["status"] {
  if (files.length > 0 && files.every((file) => file.status === "ready")) return "ready";
  if (files.some((file) => file.status === "error")) return "failed";
  return "uploading";
}
