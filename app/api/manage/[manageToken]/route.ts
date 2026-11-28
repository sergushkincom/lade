import { fail, json } from "@/lib/http";
import { uploadPlan } from "@/lib/transfers/limits";
import { getStore, toPublic } from "@/lib/transfers/store";

type Params = { params: Promise<{ manageToken: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { manageToken } = await params;
  const store = await getStore();
  const record = await store.getByManageToken(manageToken);
  if (!record) return fail("This link does not exist.", 404, "not-found");
  return json({
    transfer: toPublic(record.transfer),
    upload: uploadPlan(),
  });
}
