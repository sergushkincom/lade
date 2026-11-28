import { fail, json } from "@/lib/http";
import { extendExpiry, isFileStatus, setStatus, updateFile } from "@/lib/transfers/mutate";
import { getStore, viewOf } from "@/lib/transfers/store";
import { EXPIRY_OPTIONS, type Transfer } from "@/lib/transfers/types";

type Params = { params: Promise<{ token: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { token } = await params;
  const store = await getStore();
  const record = await store.getByToken(token);
  return json(viewOf(record));
}

export async function PATCH(request: Request, { params }: Params) {
  const { token } = await params;
  const manageToken = request.headers.get("x-lade-manage");
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Could not read that request.", 400);
  }

  if (body.action === "extend") {
    const expiry = EXPIRY_OPTIONS.find((option) => option.id === body.expiry);
    if (!expiry) return fail("Pick how long to extend.", 400);
    const transfer = await extendExpiry(token, manageToken, expiry.id);
    if (!transfer) return fail("This transfer cannot be changed.", 403);
    return json({ transfer });
  }

  if (body.action === "status") {
    const status = body.status;
    if (status !== "cancelled" && status !== "failed" && status !== "uploading") {
      return fail("That status is not allowed.", 400);
    }
    const transfer = await setStatus(token, manageToken, status);
    if (!transfer) return fail("This transfer cannot be changed.", 403);
    return json({ transfer });
  }

  if (body.action === "file" && typeof body.fileId === "string") {
    const status = typeof body.status === "string" && isFileStatus(body.status) ? body.status : undefined;
    const storageKey = storageKeyFor(body.fileId, body.storageKey);
    const transfer = await updateFile(token, manageToken, body.fileId, {
      name: typeof body.name === "string" ? body.name.slice(0, 180) : undefined,
      size: typeof body.size === "number" ? body.size : undefined,
      mime: typeof body.mime === "string" ? body.mime.slice(0, 120) : undefined,
      relativePath: typeof body.relativePath === "string" ? body.relativePath.slice(0, 240) : undefined,
      status,
      bytesUploaded: typeof body.bytesUploaded === "number" ? body.bytesUploaded : undefined,
      storageKey,
      error: typeof body.error === "string" ? body.error.slice(0, 240) : body.error === null ? null : undefined,
    });
    if (!transfer) return fail("This transfer cannot be changed.", 403);
    return json({ transfer });
  }

  return fail("Unknown update.", 400);
}

function storageKeyFor(fileId: string, value: unknown) {
  if (typeof value !== "string") return undefined;
  if (value.startsWith("blob:https://") || value.startsWith("blob:http://")) return value;
  if (value === `local:${fileId}`) return value;
  return undefined;
}

export type StatusPatch = Transfer["status"];
