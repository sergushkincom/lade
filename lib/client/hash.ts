"use client";

import { useEffect, useState } from "react";

export function useHashToken() {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const read = () => {
      const raw = window.location.hash.replace(/^#/, "");
      try {
        setToken(decodeURIComponent(raw));
      } catch {
        setToken(raw);
      }
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  return token;
}
