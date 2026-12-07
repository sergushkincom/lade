import { EXPIRY_OPTIONS, REGIONS, type ExpiryId, type RegionId } from "./types.ts";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${trim(gb.toFixed(2))} GB`;
  const mb = bytes / 1024 ** 2;
  if (mb >= 1) return `${trim(mb.toFixed(mb >= 10 ? 1 : 1))} MB`;
  const kb = bytes / 1024;
  return `${trim(kb.toFixed(kb >= 10 ? 0 : 1))} KB`;
}

function trim(value: string) {
  return value.replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
}

export function extensionOf(name: string): string {
  const base = name.split("/").pop() ?? name;
  const dot = base.lastIndexOf(".");
  if (dot <= 0 || dot === base.length - 1) return "FILE";
  return base.slice(dot + 1).slice(0, 8).toUpperCase();
}

export function expiryById(id: string) {
  return EXPIRY_OPTIONS.find((option) => option.id === id) ?? EXPIRY_OPTIONS[2];
}

export function expiresAtFrom(id: ExpiryId, from: Date) {
  const option = expiryById(id);
  const next = new Date(from.getTime());
  next.setDate(next.getDate() + option.days);
  return next.toISOString();
}

export function formatDay(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(iso));
}

export function formatDayTime(iso: string) {
  const day = formatDay(iso);
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
  return `${day}, ${time}`;
}

export function noticeExpiryLine(expiresAt: string, now: number) {
  const time = new Date(expiresAt).getTime();
  if (!Number.isFinite(time)) return "Expiry time unavailable";
  const when = formatDayTime(expiresAt);
  return time <= now ? `Expired ${when}` : `Expires ${when}`;
}

export function formatClock(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

const DAY_MS = 86_400_000;

export function daysLeft(iso: string, now: number) {
  const ms = new Date(iso).getTime() - now;
  return Math.max(0, Math.ceil(ms / DAY_MS));
}

export type ExpiryTone = "open" | "last" | "expired";

export type ExpiryLeft = {
  label: string;
  tone: ExpiryTone;
  ratio: number;
};

export function expiryLeft(expiresAt: string, now: number, createdAt?: string): ExpiryLeft {
  const end = new Date(expiresAt).getTime();
  if (!Number.isFinite(end) || end <= now) {
    return { label: "Expired", tone: "expired", ratio: 0 };
  }
  const remaining = end - now;
  const start = createdAt ? new Date(createdAt).getTime() : Number.NaN;
  const span = Number.isFinite(start) && end > start ? end - start : remaining;
  const days = Math.ceil(remaining / DAY_MS);
  return {
    label: days === 1 ? "1 day left" : `${days} days left`,
    tone: days === 1 ? "last" : "open",
    ratio: Math.min(1, remaining / span),
  };
}

export function regionById(id: string) {
  return REGIONS.find((region) => region.id === id) ?? REGIONS[0];
}

export function regionShort(id: RegionId) {
  return regionById(id).short;
}

export function slugify(value: string) {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return slug || "transfer";
}

export function formatEta(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 1) return "calculating time";
  if (seconds < 60) return "less than a minute left";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `about ${minutes} min left`;
  const hours = Math.round(minutes / 60);
  return `about ${hours} hr left`;
}
