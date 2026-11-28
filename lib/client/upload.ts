import { CHUNK_BYTES } from "@/lib/transfers/limits";
import type { UploadMode } from "@/lib/transfers/types";

type UploadArgs = {
  file: File;
  token: string;
  manageToken: string;
  fileId: string;
  mode: UploadMode;
  signal: AbortSignal;
  onProgress: (loaded: number) => void;
};

export async function uploadTransferFile(args: UploadArgs) {
  if (args.mode === "blob") return uploadBlob(args);
  return uploadLocal(args);
}

async function uploadBlob({ file, token, manageToken, fileId, signal, onProgress }: UploadArgs) {
  const { upload } = await import("@vercel/blob/client");
  const safeName = file.name.replace(/[/\\]/g, "-");
  const blob = await upload(`transfers/${token}/${fileId}/${safeName}`, file, {
    access: "private",
    handleUploadUrl: "/api/blob",
    multipart: file.size > 8 * 1024 * 1024,
    abortSignal: signal,
    clientPayload: JSON.stringify({ token, fileId, manageToken }),
    headers: { "x-lade-manage": manageToken },
    contentType: file.type || "application/octet-stream",
    onUploadProgress: ({ loaded }) => onProgress(loaded),
  });
  onProgress(file.size);
  return `blob:${blob.url}`;
}

async function uploadLocal({ file, token, manageToken, fileId, signal, onProgress }: UploadArgs) {
  const count = Math.max(1, Math.ceil(file.size / CHUNK_BYTES));
  const status = await fetch(`/api/uploads?token=${encodeURIComponent(token)}&fileId=${encodeURIComponent(fileId)}`, {
    headers: { "x-lade-manage": manageToken },
    signal,
  });
  const known = status.ok ? ((await status.json()) as { received?: number[] }).received ?? [] : [];
  const received = new Set(known);
  let confirmed = Math.min(file.size, received.size * CHUNK_BYTES);
  onProgress(confirmed);

  for (let index = 0; index < count; index += 1) {
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
    if (received.has(index)) continue;
    const start = index * CHUNK_BYTES;
    const end = Math.min(file.size, start + CHUNK_BYTES);
    const form = new FormData();
    form.set("token", token);
    form.set("fileId", fileId);
    form.set("index", String(index));
    form.set("count", String(count));
    form.set("total", String(file.size));
    form.set("chunk", file.slice(start, end), file.name);
    await postChunk(form, manageToken, signal, (loaded) => {
      onProgress(Math.min(file.size, start + loaded));
    });
    confirmed = end;
    onProgress(confirmed);
  }
  return `local:${fileId}`;
}

function postChunk(form: FormData, manageToken: string, signal: AbortSignal, onProgress: (loaded: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const fail = () => reject(new Error(xhr.responseText || "Upload failed."));
    xhr.open("POST", "/api/uploads");
    xhr.setRequestHeader("x-lade-manage", manageToken);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else {
        try {
          const body = JSON.parse(xhr.responseText) as { message?: string };
          reject(new Error(body.message || "Upload failed."));
        } catch {
          fail();
        }
      }
    };
    xhr.onerror = () => reject(new Error("The connection dropped."));
    xhr.onabort = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(form);
  });
}

export function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}
