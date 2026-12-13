const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomBytes(length: number) {
  const buffer = new Uint8Array(length);
  crypto.getRandomValues(buffer);
  return buffer;
}

function hex(buffer: Uint8Array) {
  return [...buffer].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function publicToken() {
  const chars = [...randomBytes(8)].map((byte) => alphabet[byte % alphabet.length]);
  return `${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}`;
}

export function manageToken() {
  return hex(randomBytes(24));
}

export function fileId() {
  return hex(randomBytes(8));
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return hex(new Uint8Array(digest));
}

export async function hashPassword(password: string) {
  const salt = hex(randomBytes(16));
  const hash = await sha256(`${salt}:${password}`);
  return `${salt}:${hash}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const next = await sha256(`${salt}:${password}`);
  if (next.length !== hash.length) return false;
  let mismatch = 0;
  for (let index = 0; index < next.length; index += 1) {
    mismatch |= next.charCodeAt(index) ^ hash.charCodeAt(index);
  }
  return mismatch === 0;
}
