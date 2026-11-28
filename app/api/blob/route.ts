import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";

import { fail, json } from "@/lib/http";
import { uploadPlan } from "@/lib/transfers/limits";
import { requireManage } from "@/lib/transfers/mutate";

export async function POST(request: Request) {
  if (uploadPlan().mode !== "blob") {
    return fail("Blob storage is not configured.", 404);
  }
  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return fail("Could not read that upload.", 400);
  }

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const parsed = parsePayload(clientPayload);
        if (!parsed) throw new Error("This upload is not allowed.");
        const expected = `transfers/${parsed.token}/${parsed.fileId}/`;
        if (!pathname.startsWith(expected)) throw new Error("Unexpected upload path.");
        const found = await requireManage(parsed.token, parsed.manageToken);
        if (!found) throw new Error("This upload is not allowed.");
        const file = found.record.transfer.files.find((item) => item.id === parsed.fileId);
        if (!file) throw new Error("That file is not on this transfer.");
        return {
          maximumSizeInBytes: uploadPlan().maxFileBytes,
          addRandomSuffix: true,
          tokenPayload: clientPayload,
        };
      },
    });
    return json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload was refused.";
    return fail(message, 400);
  }
}

function parsePayload(payload: string | null) {
  if (!payload) return null;
  try {
    const parsed = JSON.parse(payload) as { token?: string; fileId?: string; manageToken?: string };
    if (!parsed.token || !parsed.fileId || !parsed.manageToken) return null;
    return parsed as { token: string; fileId: string; manageToken: string };
  } catch {
    return null;
  }
}
