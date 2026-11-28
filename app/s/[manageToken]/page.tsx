import { Suspense } from "react";

import { ManageScreen } from "@/components/manage/manage-screen";

export default function ManagePage({ params }: { params: Promise<{ manageToken: string }> }) {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm text-muted-foreground">Loading transfer</p>}>
      <ManageToken params={params} />
    </Suspense>
  );
}

async function ManageToken({ params }: { params: Promise<{ manageToken: string }> }) {
  const { manageToken } = await params;
  return <ManageScreen manageToken={manageToken} />;
}
