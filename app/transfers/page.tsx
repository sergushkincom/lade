import { AppShell } from "@/components/shell/app-shell";
import { SentList } from "@/components/transfers/sent-list";

export default function TransfersPage() {
  return (
    <AppShell>
      <SentList />
    </AppShell>
  );
}
