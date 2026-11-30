"use client";

import { useEffect, useRef, useState } from "react";

import { formatBytes } from "@/lib/transfers/format";

const COUNT_MS = 620;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function useCountUp(target: number) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? target : 0));
  const shownRef = useRef(shown);

  useEffect(() => {
    const from = shownRef.current;
    if (prefersReducedMotion() || from === target) {
      if (shownRef.current !== target) {
        shownRef.current = target;
        setShown(target);
      }
      return;
    }

    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      if (prefersReducedMotion()) {
        shownRef.current = target;
        setShown(target);
        return;
      }
      const progress = Math.min(1, (now - start) / COUNT_MS);
      const eased = 1 - (1 - progress) ** 3;
      const value = progress === 1 ? target : Math.round(from + (target - from) * eased);
      if (value !== shownRef.current) {
        shownRef.current = value;
        setShown(value);
      }
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}

export function CountedBytes({ bytes }: { bytes: number }) {
  return formatBytes(useCountUp(bytes));
}
