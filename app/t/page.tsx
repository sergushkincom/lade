"use client";

import { useEffect, useState } from "react";

import { ReceiveScreen } from "@/components/receive/receive-screen";

export default function TransferPage() {
  const token = useHashId();
  if (token === null) {
    return (
      <main id="main" tabIndex={-1} className="px-4 py-10 text-sm text-muted-foreground outline-none">
        Loading transfer
      </main>
    );
  }
  return <ReceiveScreen token={token} />;
}

function useHashId() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const read = () => {
      const raw = window.location.hash.replace(/^#/, "");
      try {
        setId(decodeURIComponent(raw));
      } catch {
        setId(raw);
      }
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return id;
}
