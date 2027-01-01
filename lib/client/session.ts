export type SavedTransfer = {
  token: string;
  manageToken: string;
  title: string;
};

const sentKey = "lade-sent";
const draftKey = "lade-draft";
const workspaceKey = "lade-workspace";

/** A browser that blocks site data throws on `localStorage`. The page keeps working without saving. */
export function writeItem(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* blocked or full */
  }
}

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
  writeItem(sentKey, JSON.stringify(next));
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
  writeItem(draftKey, JSON.stringify(draft));
}

export function readWorkspace() {
  if (typeof window === "undefined") return "Atlas Studio";
  try {
    return localStorage.getItem(workspaceKey) || "Atlas Studio";
  } catch {
    return "Atlas Studio";
  }
}

export function writeWorkspace(name: string) {
  writeItem(workspaceKey, name);
}
