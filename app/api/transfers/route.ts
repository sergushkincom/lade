import { fail, json } from "@/lib/http";
import { createTransfer, parseCreate } from "@/lib/transfers/create";
import { getStore, toPublic } from "@/lib/transfers/store";

export async function GET() {
  const store = await getStore();
  const records = await store.list(40);
  return json({
    transfers: records.map((record) => toPublic(record.transfer)),
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("Could not read that request.", 400);
  }
  const parsed = parseCreate(body);
  if ("error" in parsed) return fail(parsed.error, 400, parsed.code);
  const created = await createTransfer(parsed.input);
  return json(created, 201);
}
