import type { UploadPlan } from "@/lib/transfers/types";

const MB = 1024 * 1024;

export function uploadPlan(): UploadPlan {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    return { mode: "blob", maxFileBytes: 2 * 1024 * MB };
  }
  if (process.env.VERCEL) {
    return { mode: "local", maxFileBytes: 4 * MB };
  }
  return { mode: "local", maxFileBytes: 512 * MB };
}

export const MAX_FILES = 100;
export const MAX_ZIP_BYTES = 200 * MB;
export const CHUNK_BYTES = 512 * 1024;
