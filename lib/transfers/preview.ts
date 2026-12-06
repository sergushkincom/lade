const MB = 1024 * 1024;

export const IMAGE_PREVIEW_BYTES = 8 * MB;
export const PDF_PREVIEW_BYTES = 16 * MB;
export const VIDEO_PREVIEW_BYTES = 32 * MB;
export const PDF_PREVIEW_PAGES = 5;

export type PreviewKind = "image" | "pdf" | "video";
export type PreviewOffer = "preview" | "download-only";

const IMAGES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
const VIDEOS = new Set(["video/mp4", "video/webm"]);

export function previewKind(mime: string, size: number): PreviewKind | null {
  if (!Number.isFinite(size) || size <= 0) return null;
  const type = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  if ((type === "application/pdf" || type === "application/x-pdf") && size < PDF_PREVIEW_BYTES) return "pdf";
  if (VIDEOS.has(type) && size < VIDEO_PREVIEW_BYTES) return "video";
  if (IMAGES.has(type) && size < IMAGE_PREVIEW_BYTES) return "image";
  return null;
}

export function previewOffer(mime: string, size: number): PreviewOffer {
  return previewKind(mime, size) ? "preview" : "download-only";
}

export type AccessMode = "preview" | "download";

export type AccessInput = {
  mode: AccessMode;
  status: string;
  expiresAt: string;
  now: number;
  fileReady: boolean;
  passwordOk: boolean;
  downloadLimit: number | null;
  downloadCount: number;
  kind: PreviewKind | null;
};

export type AccessDenial = {
  ok: false;
  status: number;
  code: string;
  message: string;
};

export type AccessResult = { ok: true } | AccessDenial;

export function accessDecision(input: AccessInput): AccessResult {
  if (input.status === "expired" || new Date(input.expiresAt).getTime() <= input.now) {
    return { ok: false, status: 410, code: "expired", message: "This transfer has expired." };
  }
  if (input.status !== "ready") {
    return { ok: false, status: 409, code: input.status, message: "This transfer is not ready." };
  }
  if (!input.fileReady) {
    return { ok: false, status: 404, code: "not-found", message: "That file is not available." };
  }
  if (!input.passwordOk) {
    return { ok: false, status: 401, code: "password", message: "The password is not right." };
  }
  if (input.downloadLimit !== null && input.downloadCount >= input.downloadLimit) {
    return { ok: false, status: 403, code: "limit", message: "The download limit has been reached." };
  }
  if (input.mode === "preview" && input.kind === null) {
    return { ok: false, status: 415, code: "unsupported", message: "This file can only be downloaded." };
  }
  return { ok: true };
}
