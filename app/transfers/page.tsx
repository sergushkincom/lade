import type { Metadata } from "next";

import { AppShell } from "@/components/shell/app-shell";
import { SentList } from "@/components/transfers/sent-list";

export const metadata: Metadata = { title: "Transfers" };

export default function TransfersPage() {
  return (
    <AppShell>
      <SentList />
    </AppShell>
  );
}
