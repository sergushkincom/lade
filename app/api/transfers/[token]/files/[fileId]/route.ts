import { contentDisposition, fail } from "@/lib/http";
import { readObject } from "@/lib/storage/objects";
import { verifyPassword } from "@/lib/transfers/crypto";
import { accessDecision, previewKind } from "@/lib/transfers/preview";
import { getStore, touch } from "@/lib/transfers/store";

type Params = { params: Promise<{ token: string; fileId: string }> };

export async function GET(request: Request, { params }: Params) {
  const { token, fileId } = await params;
  const preview = new URL(request.url).searchParams.get("preview") === "1";
  const store = await getStore();
  const record = await store.getByToken(token);
  if (!record) return fail("This link does not exist.", 404, "not-found");

  const transfer = record.transfer;
  const file = transfer.files.find((item) => item.id === fileId && item.status === "ready" && item.storageKey);
  const password = request.headers.get("x-lade-password") ?? "";
  const passwordOk =
    !transfer.passwordEnabled || Boolean(transfer.passwordHash && verifyPassword(password, transfer.passwordHash));
  const kind = file ? previewKind(file.mime, file.size) : null;
  const decision = accessDecision({
    mode: preview ? "preview" : "download",
    status: transfer.status,
    expiresAt: transfer.expiresAt,
    now: Date.now(),
    fileReady: Boolean(file?.storageKey),
    passwordOk,
    downloadLimit: transfer.downloadLimit,
    downloadCount: transfer.downloadCount,
    kind,
  });
  if (!decision.ok) return fail(decision.message, decision.status, decision.code);
  if (!file?.storageKey) return fail("That file is not available.", 404, "not-found");

  const object = await readObject(file.storageKey);
  if (!object) return fail("That file is no longer in storage.", 404, "missing");

  if (!preview) {
    const next = touch(transfer, { downloadCount: transfer.downloadCount + 1 });
    await store.put({ ...record, transfer: next });
  }

  return new Response(object.stream, {
    headers: {
      "content-type": file.mime || "application/octet-stream",
      "content-length": String(object.size),
      "content-disposition": contentDisposition(file.name, preview && kind !== null),
      "cache-control": "private, no-store",
    },
  });
}
