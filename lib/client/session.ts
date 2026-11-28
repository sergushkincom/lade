export type SavedTransfer = {
  token: string;
  manageToken: string;
  title: string;
};

const sentKey = "lade-sent";
const draftKey = "lade-draft";
const workspaceKey = "lade-workspace";

export function readSent(): SavedTransfer[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(sentKey) ?? "[]") as SavedTransfer[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function rememberSent(entry: SavedTransfer) {
  const next = [entry, ...readSent().filter((item) => item.token !== entry.token)].slice(0, 40);
  localStorage.setItem(sentKey, JSON.stringify(next));
}

export function manageTokenFor(token: string) {
  return readSent().find((item) => item.token === token)?.manageToken ?? null;
}

export type DraftOptions = {
  title: string;
  message: string;
  from: string;
  recipients: string[];
  delivery: "email" | "link";
  expiry: string;
  passwordEnabled: boolean;
  password: string;
  e2ee: boolean;
  downloadLimit: string;
  notify: "off" | "first" | "each";
  region: string;
};

export function readDraft(): Partial<DraftOptions> | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem(draftKey) ?? "null") as Partial<DraftOptions> | null;
  } catch {
    return null;
  }
}

export function writeDraft(draft: DraftOptions) {
  localStorage.setItem(draftKey, JSON.stringify(draft));
}

export function readWorkspace() {
  if (typeof window === "undefined") return "Atlas Studio";
  return localStorage.getItem(workspaceKey) || "Atlas Studio";
}

export function writeWorkspace(name: string) {
  localStorage.setItem(workspaceKey, name);
}
