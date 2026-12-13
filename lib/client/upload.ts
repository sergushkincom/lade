import { saveDemoBlob } from "@/lib/client/demo";

type UploadArgs = {
  file: File;
  token: string;
  fileId: string;
  signal: AbortSignal;
  startAt?: number;
  onProgress: (loaded: number) => void;
};

export async function uploadTransferFile({ file, token, fileId, signal, startAt = 0, onProgress }: UploadArgs) {
  await saveDemoBlob(token, fileId, file);
  const total = file.size;
  let loaded = Math.min(total, Math.max(0, startAt));
  onProgress(loaded);
  if (loaded >= total) return `browser:${fileId}`;

  const steps = 24;
  const slice = Math.max(1, Math.ceil((total - loaded) / steps));
  while (loaded < total) {
    await wait(45, signal);
    loaded = Math.min(total, loaded + slice);
    onProgress(loaded);
  }
  return `browser:${fileId}`;
}

export function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
