"use client";

import { useEffect, useState } from "react";

import { ManageScreen } from "@/components/manage/manage-screen";

export default function ManagePage() {
  const manageToken = useHashId();
  if (manageToken === null) return <p className="px-4 py-10 text-sm text-muted-foreground">Loading transfer</p>;
  return <ManageScreen manageToken={manageToken} />;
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
