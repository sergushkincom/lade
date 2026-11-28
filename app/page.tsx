import { AppShell } from "@/components/shell/app-shell";
import { Composer } from "@/components/transfer/composer";

export default function HomePage() {
  return (
    <AppShell bareOnMobile>
      <Composer />
    </AppShell>
  );
}
