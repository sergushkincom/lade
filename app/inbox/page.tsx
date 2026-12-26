import type { Metadata } from "next";

import { QuietPage } from "@/components/pages/quiet-page";

export const metadata: Metadata = { title: "Inbox" };

export default function InboxPage() {
  return (
    <QuietPage
      title="Inbox"
      body="Received transfers will land here once accounts exist. For now, open the link the sender gave you."
    />
  );
}
