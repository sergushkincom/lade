import { zipSync } from "fflate";

import { writeItem } from "@/lib/client/session";
import { getDemoFile } from "@/lib/demo/files";
import { fileId, hashPassword, manageToken, publicToken, verifyPassword } from "@/lib/transfers/crypto";
import { expiresAtFrom, extensionOf, regionById, slugify } from "@/lib/transfers/format";
import { MAX_FILE_BYTES, MAX_FILES, MAX_ZIP_BYTES } from "@/lib/transfers/limits";
import { accessDecision, previewKind } from "@/lib/transfers/preview";
import { rollup, toPublic, touch, viewOf } from "@/lib/transfers/public";
import {
  EXPIRY_OPTIONS,
  type DeliveryMode,
  type ExpiryId,
  type NotifyMode,
  type PublicTransfer,
  type RegionId,
  type ServerFileStatus,
  type Transfer,
  type TransferFile,
} from "@/lib/transfers/types";

const KEY = "lade-demo-records";

export type DemoRecord = {
  manageToken: string;
  transfer: Transfer;
};

export type DemoMeta = {
  transferCount: number;
  bytesUsed: number;
  maxFileBytes: number;
  storage: "browser";
};

type IncomingFile = {
  name: string;
  size: number;
  mime: string;
  relativePath: string;
};

export type CreateDemoInput = {
  title: string;
  message: string;
  senderName: string;
  senderEmail: string;
  recipients: string[];
  delivery: DeliveryMode;
  expiry: ExpiryId;
  password: string;
  passwordEnabled: boolean;
  downloadLimit: number | null;
  notify: NotifyMode;
  e2ee: boolean;
  region: RegionId;
  files: IncomingFile[];
};

export type DemoPatch =
  | { action: "status"; status: "cancelled" | "failed" | "uploading" }
  | { action: "extend"; expiry: ExpiryId }
  | {
      action: "file";
      fileId: string;
      name?: string;
      size?: number;
      mime?: string;
      relativePath?: string;
      status?: ServerFileStatus;
      bytesUploaded?: number;
      storageKey?: string | null;
      error?: string | null;
    };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Stands in for storage when the browser blocks it, so a new transfer still opens in this tab. */
let memory: DemoRecord[] = [];

function readAll(): DemoRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]") as DemoRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return memory;
  }
}

function writeAll(records: DemoRecord[]) {
  memory = records;
  writeItem(KEY, JSON.stringify(records));
}

function save(record: DemoRecord) {
  const next = [record, ...readAll().filter((item) => item.transfer.token !== record.transfer.token)].slice(0, 40);
  writeAll(next);
}

function findToken(token: string) {
  return readAll().find((item) => item.transfer.token === token) ?? null;
}

function requireManage(token: string, secret: string) {
  const record = findToken(token);
  if (!record || record.manageToken !== secret) return null;
  return record;
}

export function demoMeta(): DemoMeta {
  const records = readAll();
  const bytesUsed = records.reduce(
    (sum, record) =>
      sum + record.transfer.files.reduce((inner, file) => inner + (file.status === "ready" ? file.size : 0), 0),
    0,
  );
  return {
    transferCount: records.length,
    bytesUsed,
    maxFileBytes: MAX_FILE_BYTES,
    storage: "browser",
  };
}

export function listTransfers(): PublicTransfer[] {
  return readAll()
    .sort((a, b) => b.transfer.updatedAt.localeCompare(a.transfer.updatedAt))
    .map((record) => toPublic(record.transfer));
}

export function viewTransfer(token: string) {
  return viewOf(findToken(token));
}

export function loadManage(secret: string) {
  const record = readAll().find((item) => item.manageToken === secret);
  if (!record) return null;
  return { transfer: toPublic(record.transfer) };
}

export async function createDemoTransfer(raw: CreateDemoInput) {
  const parsed = parseCreate(raw);
  if ("error" in parsed) return parsed;

  const input = parsed.input;
  let token = publicToken();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (!findToken(token)) break;
    token = publicToken();
  }
  const secret = manageToken();
  const now = new Date().toISOString();
  const files: TransferFile[] = input.files.map((file) => ({
    id: fileId(),
    name: file.name,
    size: file.size,
    mime: file.mime || "application/octet-stream",
    extension: extensionOf(file.name),
    relativePath: file.relativePath,
    status: "queued",
    bytesUploaded: 0,
    storageKey: null,
    error: null,
  }));
  const transfer: Transfer = {
    token,
    title: input.title,
    message: input.message,
    senderName: input.senderName,
    senderEmail: input.senderEmail,
    recipients: input.recipients,
    delivery: input.delivery,
    expiresAt: expiresAtFrom(input.expiry, new Date()),
    passwordHash: input.passwordEnabled ? await hashPassword(input.password) : null,
    passwordEnabled: input.passwordEnabled,
    downloadLimit: input.downloadLimit,
    downloadCount: 0,
    notify: input.notify,
    e2ee: input.e2ee,
    region: input.region,
    status: "uploading",
    files,
    createdAt: now,
    updatedAt: now,
  };
  save({ manageToken: secret, transfer });
  return { transfer: toPublic(transfer), manageToken: secret };
}

export function patchTransfer(token: string, secret: string, body: DemoPatch) {
  const record = requireManage(token, secret);
  if (!record) return { error: "This transfer cannot be changed." };

  if (body.action === "extend") {
    const option = EXPIRY_OPTIONS.find((item) => item.id === body.expiry);
    if (!option) return { error: "Pick how long to extend." };
    if (record.transfer.status === "cancelled") return { error: "This transfer cannot be changed." };
    const currentMs = new Date(record.transfer.expiresAt).getTime();
    const base = new Date(Math.max(Date.now(), Number.isFinite(currentMs) ? currentMs : Date.now()));
    base.setDate(base.getDate() + option.days);
    const status = record.transfer.status === "expired" ? rollup(record.transfer.files) : record.transfer.status;
    const transfer = touch(record.transfer, { expiresAt: base.toISOString(), status });
    save({ ...record, transfer });
    return { transfer: toPublic(transfer) };
  }

  if (body.action === "status") {
    const transfer = touch(record.transfer, { status: body.status });
    save({ ...record, transfer });
    return { transfer: toPublic(transfer) };
  }

  const files = record.transfer.files.map((file) => {
    if (file.id !== body.fileId) return file;
    const name = body.name ?? file.name;
    const storageKey = storageKeyFor(body.fileId, body.storageKey);
    const next: TransferFile = {
      ...file,
      name,
      extension: extensionOf(name),
      size: body.size ?? file.size,
      mime: body.mime ?? file.mime,
      relativePath: body.relativePath ?? file.relativePath,
      status: body.status ?? file.status,
      bytesUploaded: body.bytesUploaded ?? file.bytesUploaded,
      error: body.error !== undefined ? body.error : file.error,
      storageKey: storageKey === undefined ? file.storageKey : storageKey,
    };
    return next;
  });
  if (!files.some((file) => file.id === body.fileId)) return { error: "This transfer cannot be changed." };
  const transfer = touch(record.transfer, { files, status: rollup(files) });
  save({ ...record, transfer });
  return { transfer: toPublic(transfer) };
}

export async function openDemoFile(token: string, fileId: string, options: { password: string; preview: boolean }) {
  const record = findToken(token);
  if (!record) return { error: "This link does not exist." };
  const transfer = record.transfer;
  const file = transfer.files.find((item) => item.id === fileId && item.status === "ready" && item.storageKey);
  const passwordOk =
    !transfer.passwordEnabled || Boolean(transfer.passwordHash && (await verifyPassword(options.password, transfer.passwordHash)));
  const kind = file ? previewKind(file.mime, file.size) : null;
  const decision = accessDecision({
    mode: options.preview ? "preview" : "download",
    status: transfer.status,
    expiresAt: transfer.expiresAt,
    now: Date.now(),
    fileReady: Boolean(file?.storageKey),
    passwordOk,
    downloadLimit: transfer.downloadLimit,
    downloadCount: transfer.downloadCount,
    kind,
  });
  if (!decision.ok) return { error: decision.message };
  const blob = await getDemoFile(token, fileId);
  if (!blob) return { error: "That file is no longer in this browser." };
  if (!options.preview) {
    save({ ...record, transfer: touch(transfer, { downloadCount: transfer.downloadCount + 1 }) });
  }
  return { blob };
}

export async function openDemoArchive(token: string, password: string) {
  const record = findToken(token);
  if (!record) return { error: "This link does not exist." };
  const transfer = record.transfer;
  if (new Date(transfer.expiresAt).getTime() <= Date.now() || transfer.status === "expired") {
    return { error: "This transfer has expired." };
  }
  if (transfer.status !== "ready") return { error: "This transfer is not ready." };
  if (transfer.passwordEnabled) {
    if (!transfer.passwordHash || !(await verifyPassword(password, transfer.passwordHash))) {
      return { error: "The password is not right." };
    }
  }
  if (transfer.downloadLimit !== null && transfer.downloadCount >= transfer.downloadLimit) {
    return { error: "The download limit has been reached." };
  }

  const ready = transfer.files.filter((file) => file.status === "ready" && file.storageKey);
  const total = ready.reduce((sum, file) => sum + file.size, 0);
  if (total > MAX_ZIP_BYTES) {
    return { error: "This pack is too large to zip here. Download the files one by one." };
  }

  const entries: Record<string, Uint8Array> = {};
  const used = new Set<string>();
  for (const file of ready) {
    const blob = await getDemoFile(token, file.id);
    if (!blob) return { error: `${file.name} is no longer in this browser.` };
    const folder = file.relativePath ? `${file.relativePath.replace(/^\/+|\/+$/g, "")}/` : "";
    let name = `${folder}${file.name}`;
    if (used.has(name)) name = `${folder}${file.id.slice(0, 4)}-${file.name}`;
    used.add(name);
    entries[name] = new Uint8Array(await blob.arrayBuffer());
  }

  const zipped = zipSync(entries, { level: 0 });
  save({ ...record, transfer: touch(transfer, { downloadCount: transfer.downloadCount + 1 }) });
  return { blob: new Blob([zipped], { type: "application/zip" }), name: `${slugify(transfer.title)}.zip` };
}

function parseCreate(raw: CreateDemoInput): { input: CreateDemoInput } | { error: string } {
  const title = clean(raw.title, 140);
  const message = clean(raw.message, 2000);
  const senderName = clean(raw.senderName, 80) || "Sender";
  const senderEmail = clean(raw.senderEmail, 120).toLowerCase();
  const delivery = raw.delivery === "email" ? "email" : "link";
  const expiry = EXPIRY_OPTIONS.some((option) => option.id === raw.expiry) ? raw.expiry : "7d";
  const notify = raw.notify === "each" || raw.notify === "first" || raw.notify === "off" ? raw.notify : "off";
  const region = regionById(raw.region).id;
  const passwordEnabled = raw.passwordEnabled === true;
  const password = typeof raw.password === "string" ? raw.password.slice(0, 128) : "";
  const e2ee = raw.e2ee === true;
  const recipients = Array.isArray(raw.recipients)
    ? raw.recipients
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim().toLowerCase())
        .filter((item) => emailPattern.test(item))
        .slice(0, 20)
    : [];
  const downloadLimit = numberLimit(raw.downloadLimit);
  const files = (Array.isArray(raw.files) ? raw.files : []).slice(0, MAX_FILES).map(parseFile).filter((file): file is IncomingFile => file !== null);

  if (!title) return { error: "Add a title before sending." };
  if (files.length === 0) return { error: "Add at least one file." };
  if (delivery === "email" && (recipients.length === 0 || !emailPattern.test(senderEmail))) {
    return { error: "Add your email and at least one recipient, or switch to a link." };
  }
  if (passwordEnabled && password.length < 4) return { error: "Use a password of at least 4 characters." };

  const oversized = files.find((file) => file.size > MAX_FILE_BYTES);
  if (oversized) return { error: `${oversized.name} is too large for this demo.` };
  if (files.some((file) => file.size <= 0)) return { error: "Remove empty files before sending." };
  const seen = new Set<string>();
  for (const file of files) {
    const key = `${file.relativePath}/${file.name}`.toLowerCase();
    if (seen.has(key)) return { error: "Two files share a name. Rename one of them." };
    seen.add(key);
  }

  return {
    input: {
      title,
      message,
      senderName,
      senderEmail,
      recipients,
      delivery,
      expiry,
      password,
      passwordEnabled,
      downloadLimit,
      notify,
      e2ee,
      region,
      files,
    },
  };
}

function clean(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function numberLimit(value: unknown) {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;
  return Math.min(10_000, Math.floor(number));
}

function parseFile(value: unknown): IncomingFile | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const name = clean(raw.name, 180);
  const size = typeof raw.size === "number" ? raw.size : Number(raw.size);
  if (!name || !Number.isFinite(size)) return null;
  return {
    name: name.replace(/[/\\]/g, "-"),
    size,
    mime: clean(raw.mime, 120) || "application/octet-stream",
    relativePath: clean(raw.relativePath, 240).replace(/^\/+/, ""),
  };
}

function storageKeyFor(fileId: string, value: string | null | undefined) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (value === `memory:${fileId}`) return value;
  return undefined;
}
