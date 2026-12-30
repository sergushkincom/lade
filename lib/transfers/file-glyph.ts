export type FileGlyph = "image" | "pdf" | "video" | "archive" | "code" | "sheet" | "text" | "file";

const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "tif", "tiff"]);
const VIDEO_EXT = new Set(["mp4", "webm", "mov", "m4v"]);
const ARCHIVE_EXT = new Set(["zip", "rar", "7z", "gz", "tgz", "tar"]);
const CODE_EXT = new Set(["json", "js", "ts", "tsx", "jsx", "css", "html", "xml"]);
const SHEET_EXT = new Set(["csv", "xls", "xlsx"]);
const TEXT_EXT = new Set(["txt", "md", "rtf"]);

export function fileGlyph(mime: string, name: string): FileGlyph {
  const type = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  const ext = extensionOf(name);

  if (type.startsWith("image/") || IMAGE_EXT.has(ext)) return "image";
  if (type === "application/pdf" || type === "application/x-pdf" || ext === "pdf") return "pdf";
  if (type.startsWith("video/") || VIDEO_EXT.has(ext)) return "video";
  if (
    type === "application/zip" ||
    type === "application/x-zip-compressed" ||
    type === "application/gzip" ||
    ARCHIVE_EXT.has(ext)
  ) {
    return "archive";
  }
  if (type === "application/json" || type.endsWith("+json") || CODE_EXT.has(ext)) return "code";
  if (type === "text/csv" || SHEET_EXT.has(ext)) return "sheet";
  if (type.startsWith("text/") || TEXT_EXT.has(ext)) return "text";
  return "file";
}

function extensionOf(name: string) {
  const base = name.split("/").pop() ?? name;
  const dot = base.lastIndexOf(".");
  if (dot <= 0 || dot === base.length - 1) return "";
  return base.slice(dot + 1).toLowerCase();
}
