"use client";

import { ReceiveScreen } from "@/components/receive/receive-screen";
import { useHashToken } from "@/lib/client/hash";

export default function TransferPage() {
  const token = useHashToken();
  if (token === null) return <p className="px-4 py-10 text-sm text-muted-foreground">Loading transfer</p>;
  return <ReceiveScreen token={token} />;
}
