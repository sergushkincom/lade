"use client";

import { ManageScreen } from "@/components/manage/manage-screen";
import { useHashToken } from "@/lib/client/hash";

export default function ManagePage() {
  const token = useHashToken();
  if (token === null) return <p className="px-4 py-10 text-sm text-muted-foreground">Loading transfer</p>;
  return <ManageScreen manageToken={token} />;
}
