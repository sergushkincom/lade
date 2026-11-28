import { Suspense } from "react";

import { ReceiveScreen } from "@/components/receive/receive-screen";

export default function TransferPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm text-muted-foreground">Loading transfer</p>}>
      <TransferToken params={params} />
    </Suspense>
  );
}

async function TransferToken({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ReceiveScreen token={token} />;
}
