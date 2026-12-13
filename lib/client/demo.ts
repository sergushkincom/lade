import { zipSync } from "fflate";

import { extensionOf, expiresAtFrom, regionById, slugify } from "@/lib/transfers/format";
import { MAX_FILE_BYTES, MAX_FILES, MAX_ZIP_BYTES } from "@/lib/transfers/limits";
import { accessDecision, previewKind } from "@/lib/transfers/preview";
import {
  EXPIRY_OPTIONS,
  type DeliveryMode,
  type ExpiryId,
  type NotifyMode,
  type PublicTransfer,
  type RegionId,
  type Transfer,
  type TransferFile,
  type TransferView,
} from "@/lib/transfers/types";

const recordsKey = "lade-demo-records";
const dbName = "lade-demo";
const blobStore = "files";

type DemoRecord = {
  manageToken: string;
  transfer: Transfer;
};

const memory = new Map<string, Blob>();

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type DemoDraft = {
  title: string;
  message: string;
  from: string;
  recipients: string[];
  delivery: DeliveryMode;
  expiry: ExpiryId;
  passwordEnabled: boolean;
  password: string;
  e2ee: boolean;
  downloadLimit: string;
  notify: NotifyMode;
  region: RegionId;
  senderName: string;
  files: { name: string; relativePath: string; file: File }[];
};

export type DemoMeta = {
  storage: "browser";
  store: string;
  maxFileBytes: number;
  transferCount: number;
  bytesUsed: number;
};

export function transferPath(token: string) {
  return `/t/#${encodeURIComponent(token)}`;
}

export function managePath(manageToken: string) {
  return `/s/#${encodeURIComponent(manageToken)}`;
}

export function transferUrl(token: string) {
  const origin = typeof window === "undefined" ? "https://lade.pages.dev" : window.location.origin;
  return `${origin}${transferPath(token)}`;
}

export function demoMeta(): DemoMeta {
  const records = readRecords();
  const bytesUsed = records.reduce(
    (sum, record) => sum + record.transfer.files.reduce((inner, file) => inner + (file.status === "ready" ? file.size : 0), 0),
    0,
  );
  return {
    storage: "browser",
    store: "this browser",
    maxFileBytes: MAX_FILE_BYTES,
    transferCount: records.length,
    bytesUsed,
  };
}

export function listDemoTransfers(): PublicTransfer[] {
  return readRecords()
    .map((record) => toPublic(record.transfer))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function demoView(token: string): TransferView {
  if (!token) return { state: "not-found" };
  return viewOf(readRecords().find((record) => record.transfer.token === token) ?? null);
}

export function demoByManage(manageToken: string): PublicTransfer | null {
  const record = readRecords().find((item) => item.manageToken === manageToken);
  return record ? toPublic(record.transfer) : null;
}

export async function createDemoTransfer(
  draft: DemoDraft,
): Promise<{ ok: true; transfer: PublicTransfer; manageToken: string } | { ok: false; message: string }> {
  const title = draft.title.trim().slice(0, 140);
  const message = draft.message.trim().slice(0, 2000);
  const senderName = draft.senderName.trim().slice(0, 80) || "Sender";
  const senderEmail = draft.from.trim().slice(0, 120).toLowerCase();
  const delivery = draft.delivery === "email" ? "email" : "link";
  const expiry = EXPIRY_OPTIONS.some((option) => option.id === draft.expiry) ? draft.expiry : "7d";
  const notify = draft.notify === "each" || draft.notify === "first" || draft.notify === "off" ? draft.notify : "off";
  const region = regionById(draft.region).id;
  const password = draft.password.slice(0, 128);
  const recipients = draft.recipients
    .map((item) => item.trim().toLowerCase())
    .filter((item) => emailPattern.test(item))
    .slice(0, 20);
  const downloadLimit = numberLimit(draft.downloadLimit);
  const files = draft.files.slice(0, MAX_FILES).map((file) => ({
    name: file.name.trim().replace(/[/\\]/g, "-").slice(0, 180),
    relativePath: file.relativePath.trim().replace(/^\/+/, "").slice(0, 240),
    file: file.file,
  }));

  if (!title) return { ok: false, message: "Add a title before sending." };
  if (files.length === 0) return { ok: false, message: "Add at least one file." };
  if (delivery === "email" && (recipients.length === 0 || !emailPattern.test(senderEmail))) {
    return { ok: false, message: "Add your email and at least one recipient, or switch to a link." };
  }
  if (draft.passwordEnabled && password.length < 4) {
    return { ok: false, message: "Use a password of at least 4 characters." };
  }
  const oversized = files.find((file) => file.file.size > MAX_FILE_BYTES);
  if (oversized) return { ok: false, message: `${oversized.name} is too large for this deployment.` };
  if (files.some((file) => file.file.size <= 0)) return { ok: false, message: "Remove empty files before sending." };
  const seen = new Set<string>();
  for (const file of files) {
    const key = `${file.relativePath}/${file.name}`.toLowerCase();
    if (seen.has(key)) return { ok: false, message: "Two files share a name. Rename one of them." };
    seen.add(key);
  }

  const records = readRecords();
  let token = publicToken();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (!records.some((record) => record.transfer.token === token)) break;
    token = publicToken();
  }
  const secret = manageSecret();
  const now = new Date().toISOString();
  const transferFiles: TransferFile[] = files.map((file) => ({
    id: newFileId(),
    name: file.name,
    size: file.file.size,
    mime: file.file.type || "application/octet-stream",
    extension: extensionOf(file.name),
    relativePath: file.relativePath,
    status: "queued",
    bytesUploaded: 0,
    storageKey: null,
    error: null,
  }));
  const transfer: Transfer = {
    token,
    title,
    message,
    senderName,
    senderEmail,
    recipients,
    delivery,
    expiresAt: expiresAtFrom(expiry, new Date()),
    passwordHash: draft.passwordEnabled ? await hashPassword(password) : null,
    passwordEnabled: draft.passwordEnabled,
    downloadLimit,
    downloadCount: 0,
    notify,
    e2ee: draft.e2ee,
    region,
    status: "uploading",
    files: transferFiles,
    createdAt: now,
    updatedAt: now,
  };
  records.unshift({ manageToken: secret, transfer });
  writeRecords(records);
  await Promise.all(transferFiles.map((file, index) => saveDemoBlob(token, file.id, files[index].file)));
  return { ok: true, transfer: toPublic(transfer), manageToken: secret };
}

export function updateDemoFile(
  token: string,
  manageToken: string,
  fileId: string,
  patch: Partial<Pick<TransferFile, "name" | "size" | "mime" | "relativePath" | "status" | "bytesUploaded" | "storageKey" | "error">>,
): PublicTransfer | null {
  return mutate(token, manageToken, (current) => {
    const files = current.files.map((file) => {
      if (file.id !== fileId) return file;
      const name = patch.name ?? file.name;
      const storageKey = storageKeyFor(fileId, patch.storageKey, file.storageKey);
      return {
        ...file,
        ...defined(patch),
        name,
        extension: extensionOf(name),
        storageKey,
      };
    });
    if (!files.some((file) => file.id === fileId)) return null;
    return touch(current, { files, status: rollup(files) });
  });
}

export function setDemoStatus(token: string, manageToken: string, status: Transfer["status"]): PublicTransfer | null {
  if (status !== "cancelled" && status !== "failed" && status !== "uploading") return null;
  return mutate(token, manageToken, (current) => touch(current, { status }));
}

export function extendDemoExpiry(token: string, manageToken: string, expiry: ExpiryId): PublicTransfer | null {
  return mutate(token, manageToken, (current) => {
    if (current.status === "cancelled") return null;
    const option = EXPIRY_OPTIONS.find((item) => item.id === expiry);
    if (!option) return null;
    const currentMs = new Date(current.expiresAt).getTime();
    const base = new Date(Math.max(Date.now(), Number.isFinite(currentMs) ? currentMs : Date.now()));
    base.setDate(base.getDate() + option.days);
    const status = current.status === "expired" ? rollup(current.files) : current.status;
    return touch(current, { expiresAt: base.toISOString(), status });
  });
}

export async function openDemoFile(
  token: string,
  fileId: string,
  password: string,
  preview: boolean,
): Promise<{ ok: true; blob: Blob } | { ok: false; message: string }> {
  const records = readRecords();
  const index = records.findIndex((record) => record.transfer.token === token);
  if (index < 0) return { ok: false, message: "This link does not exist." };
  const transfer = records[index].transfer;
  const file = transfer.files.find((item) => item.id === fileId && item.status === "ready" && item.storageKey);
  const passwordOk = !transfer.passwordEnabled || Boolean(transfer.passwordHash && (await verifyPassword(password, transfer.passwordHash)));
  const kind = file ? previewKind(file.mime, file.size) : null;
  const decision = accessDecision({
    mode: preview ? "preview" : "download",
    status: transfer.status,
    expiresAt: transfer.expiresAt,
    now: Date.now(),
    fileReady: Boolean(file?.storageKey),
    passwordOk,
    downloadLimit: transfer.downloadLimit,
    downloadCount: transfer.downloadCount,
    kind,
  });
  if (!decision.ok) return { ok: false, message: decision.message };
  if (!file) return { ok: false, message: "That file is not available." };
  const blob = await readDemoBlob(token, file.id);
  if (!blob) return { ok: false, message: "That file is no longer in storage." };
  if (!preview) {
    records[index] = { ...records[index], transfer: touch(transfer, { downloadCount: transfer.downloadCount + 1 }) };
    writeRecords(records);
  }
  return { ok: true, blob };
}

export async function zipDemoTransfer(
  token: string,
  password: string,
): Promise<{ ok: true; blob: Blob; name: string } | { ok: false; message: string }> {
  const records = readRecords();
  const index = records.findIndex((record) => record.transfer.token === token);
  if (index < 0) return { ok: false, message: "This link does not exist." };
  const transfer = records[index].transfer;
  if (new Date(transfer.expiresAt).getTime() <= Date.now() || transfer.status === "expired") {
    return { ok: false, message: "This transfer has expired." };
  }
  if (transfer.status !== "ready") return { ok: false, message: "This transfer is not ready." };
  if (transfer.passwordEnabled) {
    if (!transfer.passwordHash || !(await verifyPassword(password, transfer.passwordHash))) {
      return { ok: false, message: "The password is not right." };
    }
  }
  if (transfer.downloadLimit !== null && transfer.downloadCount >= transfer.downloadLimit) {
    return { ok: false, message: "The download limit has been reached." };
  }
  const ready = transfer.files.filter((file) => file.status === "ready" && file.storageKey);
  const total = ready.reduce((sum, file) => sum + file.size, 0);
  if (total > MAX_ZIP_BYTES) {
    return { ok: false, message: "This pack is too large to zip here. Download the files one by one." };
  }
  const entries: Record<string, Uint8Array> = {};
  const used = new Set<string>();
  for (const file of ready) {
    const blob = await readDemoBlob(token, file.id);
    if (!blob) return { ok: false, message: `${file.name} is no longer in storage.` };
    const folder = file.relativePath ? `${file.relativePath.replace(/^\/+|\/+$/g, "")}/` : "";
    let name = `${folder}${file.name}`;
    if (used.has(name)) name = `${folder}${file.id.slice(0, 4)}-${file.name}`;
    used.add(name);
    entries[name] = new Uint8Array(await blob.arrayBuffer());
  }
  const zipped = zipSync(entries, { level: 0 });
  records[index] = { ...records[index], transfer: touch(transfer, { downloadCount: transfer.downloadCount + 1 }) };
  writeRecords(records);
  return {
    ok: true,
    blob: new Blob([zipped], { type: "application/zip" }),
    name: `${slugify(transfer.title)}.zip`,
  };
}

export async function saveDemoBlob(token: string, fileId: string, blob: Blob) {
  const key = blobKey(token, fileId);
  memory.set(key, blob);
  if (typeof indexedDB === "undefined") return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(blobStore, "readwrite");
      tx.objectStore(blobStore).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // The in-memory copy still covers this tab.
  }
}

async function readDemoBlob(token: string, fileId: string) {
  const key = blobKey(token, fileId);
  const cached = memory.get(key);
  if (cached) return cached;
  if (typeof indexedDB === "undefined") return null;
  try {
    const db = await openDb();
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(blobStore, "readonly");
      const request = tx.objectStore(blobStore).get(key);
      request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null);
      request.onerror = () => reject(request.error);
    });
    db.close();
    if (blob) memory.set(key, blob);
    return blob;
  } catch {
    return null;
  }
}

function mutate(token: string, manageToken: string, change: (transfer: Transfer) => Transfer | null) {
  const records = readRecords();
  const index = records.findIndex((record) => record.transfer.token === token && record.manageToken === manageToken);
  if (index < 0) return null;
  const next = change(records[index].transfer);
  if (!next) return null;
  records[index] = { ...records[index], transfer: next };
  writeRecords(records);
  return toPublic(next);
}

function readRecords(): DemoRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(recordsKey) ?? "[]") as DemoRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRecords(records: DemoRecord[]) {
  localStorage.setItem(recordsKey, JSON.stringify(records));
}

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(blobStore)) db.createObjectStore(blobStore);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function blobKey(token: string, fileId: string) {
  return `${token}:${fileId}`;
}

function toPublic(transfer: Transfer): PublicTransfer {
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
    files: transfer.files.map((file) => ({
      id: file.id,
      name: file.name,
      size: file.size,
      mime: file.mime,
      extension: file.extension,
      relativePath: file.relativePath,
      status: file.status,
      bytesUploaded: file.bytesUploaded,
      error: file.error,
    })),
    createdAt: transfer.createdAt,
    updatedAt: transfer.updatedAt,
  };
}

function touch(transfer: Transfer, patch: Partial<Transfer>): Transfer {
  return { ...transfer, ...patch, updatedAt: new Date().toISOString() };
}

function viewOf(record: DemoRecord | null, now = Date.now()): TransferView {
  if (!record) return { state: "not-found" };
  const transfer = record.transfer;
  if (transfer.status === "cancelled") return { state: "cancelled", title: transfer.title };
  if (transfer.status === "failed") return { state: "failed", title: transfer.title };
  if (transfer.status !== "ready" && transfer.status !== "expired") return { state: "uploading", title: transfer.title };
  if (transfer.status === "expired" || new Date(transfer.expiresAt).getTime() <= now) {
    return { state: "expired", title: transfer.title, expiresAt: transfer.expiresAt };
  }
  return { state: "ready", transfer: toPublic(transfer) };
}

function rollup(files: TransferFile[]): Transfer["status"] {
  if (files.length > 0 && files.every((file) => file.status === "ready")) return "ready";
  if (files.some((file) => file.status === "error")) return "failed";
  return "uploading";
}

function defined<T extends Record<string, unknown>>(patch: T) {
  return Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
}

function storageKeyFor(fileId: string, patch: string | null | undefined, current: string | null) {
  if (patch === undefined) return current;
  if (patch === null) return null;
  if (patch === `browser:${fileId}`) return patch;
  return current;
}

function numberLimit(value: string) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;
  return Math.min(10_000, Math.floor(number));
}

function publicToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const chars = [...bytes].map((byte) => alphabet[byte % alphabet.length]);
  return `${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}`;
}

function manageSecret() {
  return hex(crypto.getRandomValues(new Uint8Array(24)));
}

function newFileId() {
  return hex(crypto.getRandomValues(new Uint8Array(8)));
}

function hex(bytes: Uint8Array) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await sha256(`${salt}:${password}`);
  return `${salt}:${hash}`;
}

async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const next = await sha256(`${salt}:${password}`);
  if (next.length !== hash.length) return false;
  let diff = 0;
  for (let index = 0; index < next.length; index += 1) diff |= next.charCodeAt(index) ^ hash.charCodeAt(index);
  return diff === 0;
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return hex(new Uint8Array(digest));
}
