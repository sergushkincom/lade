import type { Metadata } from "next";

import { QuietPage } from "@/components/pages/quiet-page";

export const metadata: Metadata = { title: "File requests" };

export default function RequestsPage() {
  return (
    <QuietPage
      title="File requests"
      body="Asking someone else to upload is not in this version. You can still send a transfer from the new transfer screen."
    />
  );
}
