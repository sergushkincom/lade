import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function publicToken() {
  const bytes = randomBytes(8);
  const chars = [...bytes].map((byte) => alphabet[byte % alphabet.length]);
  return `${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}`;
}

export function manageToken() {
  return randomBytes(24).toString("hex");
}

export function fileId() {
  return randomBytes(8).toString("hex");
}

export function hashManage(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function manageMatches(token: string, hash: string) {
  const next = Buffer.from(hashManage(token), "hex");
  const prev = Buffer.from(hash, "hex");
  if (next.length !== prev.length || prev.length === 0) return false;
  return timingSafeEqual(next, prev);
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const next = scryptSync(password, salt, 32);
  const prev = Buffer.from(hash, "hex");
  if (next.length !== prev.length) return false;
  return timingSafeEqual(next, prev);
}
