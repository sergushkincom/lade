import { storedBytes } from "@/lib/storage/objects";
import { json } from "@/lib/http";
import { uploadPlan } from "@/lib/transfers/limits";
import { getStore } from "@/lib/transfers/store";

export async function GET() {
  const store = await getStore();
  const records = await store.list(200);
  const plan = uploadPlan();
  let bytes = 0;
  try {
    bytes = await storedBytes();
  } catch {
    bytes = records.reduce(
      (sum, record) => sum + record.transfer.files.reduce((inner, file) => inner + (file.status === "ready" ? file.size : 0), 0),
      0,
    );
  }
  return json({
    storage: plan.mode,
    store: store.kind,
    maxFileBytes: plan.maxFileBytes,
    transferCount: records.length,
    bytesUsed: bytes,
  });
}
