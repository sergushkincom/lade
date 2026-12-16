"use client";

import { useEffect, useRef, useState } from "react";

import { downloadDuration, downloadStatus } from "@/lib/transfers/download-progress";

export const ARCHIVE_KEY = "archive";

const RING_RADIUS = 8;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export type Prepared = { error: string } | { save: () => void };

export type DownloadRun = {
  key: string;
  label: string;
  bytes: number;
  done: string;
  prepare: () => Promise<Prepared>;
};

export type DownloadOutcome =
  | { status: "done" }
  | { status: "busy" }
  | { status: "cancelled" }
  | { status: "error"; message: string };

type Signal = { cancelled: boolean; frame: number };

export function useDownloadProgress() {
  const [active, setActive] = useState<{ key: string; value: number } | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [done, setDone] = useState<ReadonlySet<string>>(() => new Set());
  const [status, setStatus] = useState("");
  const busy = useRef(false);
  const signalRef = useRef<Signal>({ cancelled: false, frame: 0 });

  useEffect(() => {
    const signal = { cancelled: false, frame: 0 };
    signalRef.current = signal;
    return () => {
      signal.cancelled = true;
      cancelAnimationFrame(signal.frame);
    };
  }, []);

  async function start(run: DownloadRun): Promise<DownloadOutcome> {
    if (busy.current) return { status: "busy" };
    busy.current = true;
    const signal = signalRef.current;
    const reduced = prefersReducedMotion();
    setPendingKey(run.key);
    if (!reduced) {
      setActive({ key: run.key, value: 0 });
      setStatus(downloadStatus(run.label, 0));
    }

    let prepared: Prepared;
    try {
      prepared = await run.prepare();
    } catch (error) {
      return stop(signal, error instanceof Error ? error.message : "Could not download that file.");
    }
    if (signal.cancelled) return { status: "cancelled" };
    if ("error" in prepared) return stop(signal, prepared.error);

    if (!reduced) {
      await play(downloadDuration(run.bytes), (value) => {
        if (signal.cancelled) return;
        setActive({ key: run.key, value });
        if (value >= 100) return;
        const next = downloadStatus(run.label, value);
        setStatus((current) => (current === next ? current : next));
      }, signal);
      if (signal.cancelled) return { status: "cancelled" };
    }

    try {
      prepared.save();
    } catch (error) {
      return stop(signal, error instanceof Error ? error.message : "Could not download that file.");
    }
    if (signal.cancelled) return { status: "cancelled" };

    setActive(null);
    setPendingKey(null);
    setDone((current) => {
      const next = new Set(current);
      next.add(run.key);
      return next;
    });
    setStatus(run.done);
    busy.current = false;
    return { status: "done" };
  }

  function stop(signal: Signal, message: string): DownloadOutcome {
    if (!signal.cancelled) {
      setActive(null);
      setPendingKey(null);
      setStatus(message);
    }
    busy.current = false;
    return signal.cancelled ? { status: "cancelled" } : { status: "error", message };
  }

  return { active, pendingKey, done, status, start };
}

export function ProgressRing({ value, label }: { value: number; label: string }) {
  const shown = clamp(value);
  const offset = RING_LENGTH * (1 - shown / 100);
  return (
    <span
      className="inline-flex"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      aria-valuetext={`${shown} percent`}
      aria-label={label}
    >
      <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
        <circle className="download-ring-track" cx="12" cy="12" r={RING_RADIUS} strokeWidth="2" />
        {shown > 0 ? (
          <circle
            className="download-ring-value"
            cx="12"
            cy="12"
            r={RING_RADIUS}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={offset}
            transform="rotate(-90 12 12)"
          />
        ) : null}
      </svg>
    </span>
  );
}

export function DownloadAllBar({ value }: { value: number }) {
  const shown = clamp(value);
  return (
    <span
      className="download-all-track pointer-events-none absolute inset-x-3 bottom-2 z-0 h-1.5 overflow-hidden rounded-full"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      aria-valuetext={`${shown} percent`}
      aria-label="All files"
    >
      <span className="download-all-fill block h-full rounded-full" style={{ width: `${shown}%` }} />
    </span>
  );
}

function clamp(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function play(duration: number, onValue: (value: number) => void, signal: Signal) {
  return new Promise<void>((resolve) => {
    const start = performance.now();
    const tick = (now: number) => {
      if (signal.cancelled || prefersReducedMotion()) {
        resolve();
        return;
      }
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      onValue(t === 1 ? 100 : Math.min(99, Math.round(eased * 100)));
      if (t < 1) signal.frame = requestAnimationFrame(tick);
      else resolve();
    };
    signal.frame = requestAnimationFrame(tick);
  });
}
