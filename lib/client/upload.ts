import { putDemoFile } from "@/lib/demo/files";

type UploadArgs = {
  file: File;
  token: string;
  fileId: string;
  signal: AbortSignal;
  onProgress: (loaded: number) => void;
};

type Held = { loaded: number; size: number };

const held = new Map<string, Held>();

export async function uploadTransferFile({ file, token, fileId, signal, onProgress }: UploadArgs) {
  const key = `${token}:${fileId}`;
  const known = held.get(key);
  const start = known && known.size === file.size ? known.loaded : 0;
  onProgress(start);

  if (start < file.size) {
    const remaining = file.size - start;
    const totalMs = Math.min(2200, Math.max(800, remaining / 40_000));
    const steps = 24;
    const stepBytes = remaining / steps;
    const stepMs = totalMs / steps;
    for (let step = 1; step <= steps; step += 1) {
      await wait(stepMs, signal);
      const loaded = Math.min(file.size, Math.round(start + stepBytes * step));
      held.set(key, { loaded, size: file.size });
      onProgress(loaded);
    }
  }

  await putDemoFile(token, fileId, file);
  held.delete(key);
  onProgress(file.size);
  return `memory:${fileId}`;
}

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}
