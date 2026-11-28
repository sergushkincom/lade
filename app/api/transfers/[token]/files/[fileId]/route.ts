import { contentDisposition, fail } from "@/lib/http";
import { readObject } from "@/lib/storage/objects";
import { verifyPassword } from "@/lib/transfers/crypto";
import { getStore, touch } from "@/lib/transfers/store";

type Params = { params: Promise<{ token: string; fileId: string }> };

export async function GET(request: Request, { params }: Params) {
  const { token, fileId } = await params;
  const url = new URL(request.url);
  const preview = url.searchParams.get("preview") === "1";
  const store = await getStore();
  const record = await store.getByToken(token);
  if (!record) return fail("This link does not exist.", 404, "not-found");
  const transfer = record.transfer;
  if (transfer.status === "expired" || new Date(transfer.expiresAt).getTime() <= Date.now()) {
    return fail("This transfer has expired.", 410, "expired");
  }
  if (transfer.status !== "ready") {
    return fail("This transfer is not ready.", 409, transfer.status);
  }
  const file = transfer.files.find((item) => item.id === fileId && item.status === "ready" && item.storageKey);
  if (!file || !file.storageKey) return fail("That file is not available.", 404, "not-found");

  const password = request.headers.get("x-lade-password") ?? "";
  if (transfer.passwordEnabled) {
    if (!transfer.passwordHash || !verifyPassword(password, transfer.passwordHash)) {
      return fail("The password is not right.", 401, "password");
    }
  }

  if (!preview && transfer.downloadLimit !== null && transfer.downloadCount >= transfer.downloadLimit) {
    return fail("The download limit has been reached.", 403, "limit");
  }

  const object = await readObject(file.storageKey);
  if (!object) return fail("That file is no longer in storage.", 404, "missing");

  if (!preview) {
    const next = touch(transfer, { downloadCount: transfer.downloadCount + 1 });
    await store.put({ ...record, transfer: next });
  }

  const image = /^image\/(png|jpeg|gif|webp)$/.test(file.mime);
  return new Response(object.stream, {
    headers: {
      "content-type": preview && image ? file.mime : file.mime || "application/octet-stream",
      "content-length": String(object.size),
      "content-disposition": contentDisposition(file.name, preview && image),
      "cache-control": "private, no-store",
    },
  });
}
