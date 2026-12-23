import { previewKind, type PreviewKind } from "./preview.ts";

const TEXT_BYTES = 256 * 1024;
const TEXT_TYPES = new Set([
  "application/json",
  "application/ld+json",
  "text/plain",
  "text/markdown",
  "text/csv",
  "text/xml",
  "application/xml",
]);
const TEXT_EXT = new Set(["json", "txt", "md", "csv", "xml"]);
const IMAGE_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};
const VIDEO_EXT: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
};

export type LocalPreviewKind = PreviewKind | "text";

export function fileExtension(name: string) {
  const base = name.split("/").pop() ?? name;
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return "";
  return base.slice(dot + 1).toLowerCase();
}

export function resolvedMime(file: { type: string; name: string }) {
  const mime = file.type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (mime && mime !== "application/octet-stream") return mime;
  const ext = fileExtension(file.name);
  if (ext === "pdf") return "application/pdf";
  if (IMAGE_EXT[ext]) return IMAGE_EXT[ext];
  if (VIDEO_EXT[ext]) return VIDEO_EXT[ext];
  if (TEXT_EXT.has(ext)) return ext === "json" ? "application/json" : `text/${ext === "txt" ? "plain" : ext}`;
  return mime;
}

export function localPreviewKind(file: { type: string; name: string; size: number }): LocalPreviewKind | null {
  if (!Number.isFinite(file.size) || file.size <= 0) return null;
  const mime = resolvedMime(file);
  const media = previewKind(mime, file.size);
  if (media) return media;
  if (file.size >= TEXT_BYTES) return null;
  if (TEXT_TYPES.has(mime) || mime.startsWith("text/")) return "text";
  if (!file.type && TEXT_EXT.has(fileExtension(file.name))) return "text";
  return null;
}

export function canThumb(file: { type: string; name: string; size: number }) {
  const kind = localPreviewKind(file);
  return kind === "image" || kind === "pdf";
}
