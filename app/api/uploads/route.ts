import { fail, json } from "@/lib/http";
import { finalizeLocal, receivedChunks, writeChunk } from "@/lib/storage/objects";
import { CHUNK_BYTES, uploadPlan } from "@/lib/transfers/limits";
import { requireManage, updateFile } from "@/lib/transfers/mutate";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "";
  const fileId = url.searchParams.get("fileId") ?? "";
  const manageToken = request.headers.get("x-lade-manage");
  const found = await requireManage(token, manageToken);
  if (!found) return fail("This upload is not allowed.", 403);
  const file = found.record.transfer.files.find((item) => item.id === fileId);
  if (!file) return fail("That file is not on this transfer.", 404);
  const received = await receivedChunks(fileId);
  return json({ received });
}

export async function POST(request: Request) {
  if (uploadPlan().mode !== "local") {
    return fail("This deployment accepts uploads through Blob.", 409, "use-blob");
  }
  const manageToken = request.headers.get("x-lade-manage");
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("Could not read that upload.", 400);
  }
  const token = String(form.get("token") ?? "");
  const fileId = String(form.get("fileId") ?? "");
  const index = Number(form.get("index"));
  const count = Number(form.get("count"));
  const total = Number(form.get("total"));
  const chunk = form.get("chunk");
  if (!(chunk instanceof File)) return fail("Missing a chunk.", 400);
  if (!Number.isInteger(index) || !Number.isInteger(count) || index < 0 || count < 1 || index >= count || count > 20_000) {
    return fail("That chunk is out of range.", 400);
  }
  if (chunk.size > CHUNK_BYTES + 1024) return fail("That chunk is too large.", 400);

  const found = await requireManage(token, manageToken);
  if (!found) return fail("This upload is not allowed.", 403);
  const file = found.record.transfer.files.find((item) => item.id === fileId);
  if (!file) return fail("That file is not on this transfer.", 404);
  if (file.size !== total) return fail("The file size changed.", 400);

  const body = Buffer.from(await chunk.arrayBuffer());
  await writeChunk(fileId, index, body);
  const received = await receivedChunks(fileId);
  const bytesUploaded = Math.min(file.size, received.length * CHUNK_BYTES);

  if (received.length === count) {
    const size = await finalizeLocal(fileId, count);
    const transfer = await updateFile(token, manageToken, fileId, {
      status: "ready",
      bytesUploaded: size,
      storageKey: `local:${fileId}`,
      error: null,
    });
    return json({ complete: true, received, transfer });
  }

  await updateFile(token, manageToken, fileId, {
    status: "uploading",
    bytesUploaded,
    error: null,
  });
  return json({ complete: false, received });
}
