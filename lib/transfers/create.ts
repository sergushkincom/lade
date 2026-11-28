import { extensionOf, expiresAtFrom, regionById } from "@/lib/transfers/format";
import { uploadPlan, MAX_FILES } from "@/lib/transfers/limits";
import { fileId, hashManage, hashPassword, manageToken, publicToken } from "@/lib/transfers/crypto";
import { getStore, toPublic, type TransferRecord } from "@/lib/transfers/store";
import {
  EXPIRY_OPTIONS,
  type DeliveryMode,
  type ExpiryId,
  type NotifyMode,
  type RegionId,
  type Transfer,
  type TransferFile,
} from "@/lib/transfers/types";

export type IncomingFile = {
  name: string;
  size: number;
  mime: string;
  relativePath: string;
};

export type CreateInput = {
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

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseCreate(body: unknown): { input: CreateInput } | { error: string; code?: string } {
  if (!body || typeof body !== "object") return { error: "Missing transfer." };
  const raw = body as Record<string, unknown>;
  const title = clean(raw.title, 140);
  const message = clean(raw.message, 2000);
  const senderName = clean(raw.senderName, 80) || "Sender";
  const senderEmail = clean(raw.senderEmail, 120).toLowerCase();
  const delivery = raw.delivery === "email" ? "email" : "link";
  const expiry = EXPIRY_OPTIONS.some((option) => option.id === raw.expiry)
    ? (raw.expiry as ExpiryId)
    : "7d";
  const notify = raw.notify === "each" || raw.notify === "first" || raw.notify === "off" ? raw.notify : "off";
  const region = regionById(typeof raw.region === "string" ? raw.region : "eu-fra").id;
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
  const files = Array.isArray(raw.files) ? raw.files.slice(0, MAX_FILES).map(parseFile).filter((file): file is IncomingFile => file !== null) : [];

  if (!title) return { error: "Add a title before sending." };
  if (files.length === 0) return { error: "Add at least one file." };
  if (delivery === "email" && (recipients.length === 0 || !emailPattern.test(senderEmail))) {
    return { error: "Add your email and at least one recipient, or switch to a link." };
  }
  if (passwordEnabled && password.length < 4) {
    return { error: "Use a password of at least 4 characters." };
  }

  const plan = uploadPlan();
  const oversized = files.find((file) => file.size > plan.maxFileBytes);
  if (oversized) {
    return {
      error: `${oversized.name} is too large for this deployment.`,
      code: "too-large",
    };
  }
  if (files.some((file) => file.size <= 0)) {
    return { error: "Remove empty files before sending." };
  }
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

export async function createTransfer(input: CreateInput) {
  const store = await getStore();
  const now = new Date().toISOString();
  let token = publicToken();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const existing = await store.getByToken(token);
    if (!existing) break;
    token = publicToken();
  }
  const secret = manageToken();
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
    passwordHash: input.passwordEnabled ? hashPassword(input.password) : null,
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
  const record: TransferRecord = { manageTokenHash: hashManage(secret), transfer };
  await store.create(record);
  return { transfer: toPublic(transfer), manageToken: secret, upload: uploadPlan() };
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
