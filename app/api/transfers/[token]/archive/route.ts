import { zipSync } from "fflate";

import { contentDisposition, fail } from "@/lib/http";
import { readObject } from "@/lib/storage/objects";
import { verifyPassword } from "@/lib/transfers/crypto";
import { slugify } from "@/lib/transfers/format";
import { MAX_ZIP_BYTES } from "@/lib/transfers/limits";
import { getStore, touch } from "@/lib/transfers/store";

type Params = { params: Promise<{ token: string }> };

export async function POST(request: Request, { params }: Params) {
  const { token } = await params;
  const store = await getStore();
  const record = await store.getByToken(token);
  if (!record) return fail("This link does not exist.", 404, "not-found");
  const transfer = record.transfer;
  if (new Date(transfer.expiresAt).getTime() <= Date.now() || transfer.status === "expired") {
    return fail("This transfer has expired.", 410, "expired");
  }
  if (transfer.status !== "ready") return fail("This transfer is not ready.", 409, transfer.status);

  let password = "";
  try {
    const body = (await request.json()) as { password?: string };
    password = body.password ?? "";
  } catch {
    password = "";
  }
  if (transfer.passwordEnabled) {
    if (!transfer.passwordHash || !verifyPassword(password, transfer.passwordHash)) {
      return fail("The password is not right.", 401, "password");
    }
  }
  if (transfer.downloadLimit !== null && transfer.downloadCount >= transfer.downloadLimit) {
    return fail("The download limit has been reached.", 403, "limit");
  }

  const ready = transfer.files.filter((file) => file.status === "ready" && file.storageKey);
  const total = ready.reduce((sum, file) => sum + file.size, 0);
  if (total > MAX_ZIP_BYTES) {
    return fail("This pack is too large to zip here. Download the files one by one.", 413, "too-large");
  }

  const entries: Record<string, Uint8Array> = {};
  const used = new Set<string>();
  for (const file of ready) {
    const object = await readObject(file.storageKey!);
    if (!object) return fail(`${file.name} is no longer in storage.`, 404, "missing");
    const bytes = new Uint8Array(await new Response(object.stream).arrayBuffer());
    const folder = file.relativePath ? `${file.relativePath.replace(/^\/+|\/+$/g, "")}/` : "";
    let name = `${folder}${file.name}`;
    if (used.has(name)) name = `${folder}${file.id.slice(0, 4)}-${file.name}`;
    used.add(name);
    entries[name] = bytes;
  }

  const zipped = zipSync(entries, { level: 0 });
  const next = touch(transfer, { downloadCount: transfer.downloadCount + 1 });
  await store.put({ ...record, transfer: next });
  return new Response(Buffer.from(zipped), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": contentDisposition(`${slugify(transfer.title)}.zip`, false),
      "cache-control": "private, no-store",
    },
  });
}
