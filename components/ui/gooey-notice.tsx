"use client";

/*
  Pill-to-card gooey notice, adapted from goey-toast (MIT).
  https://github.com/anl331/goey-toast
  Copyright (c) 2026. Used under the MIT License.
*/

import { CheckIcon, ClockIcon, XIcon } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

import { noticeExpiryLine } from "@/lib/transfers/format";

export type GooeyTitle = "Link copied" | "Upload done" | "Link expired";

type Notice = {
  id: number;
  title: GooeyTitle;
  expiresAt: string;
  replay: number;
};

const listeners = new Set<() => void>();
let notices: Notice[] = [];
let seq = 0;
const empty: Notice[] = [];

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return notices;
}

function getServerSnapshot() {
  return empty;
}

export function showGooeyNotice(input: { title: GooeyTitle; expiresAt: string }) {
  if (typeof window === "undefined") return;
  const match = notices.find((item) => item.title === input.title && item.expiresAt === input.expiresAt);
  if (match) {
    notices = notices.map((item) => (item.id === match.id ? { ...item, replay: item.replay + 1 } : item));
    emit();
    return;
  }
  const next: Notice = { id: ++seq, replay: 0, title: input.title, expiresAt: input.expiresAt };
  notices = [...notices.filter((item) => item.title !== input.title), next].slice(-3);
  emit();
}

export function dismissGooeyNotice(id: number) {
  const next = notices.filter((item) => item.id !== id);
  if (next.length === notices.length) return;
  notices = next;
  emit();
}

const PILL_W = 196;
const CARD_W = 300;
const PILL_H = 44;
const CARD_H = 92;
const HOLD_MS = 280;
const MORPH_MS = 700;
const READ_MS = 4600;
const LEAVE_MS = 180;

type Bounds = { pillW: number; cardW: number; pillH: number; cardH: number };

type Frame = {
  width: number;
  height: number;
  radius: number;
  blur: number;
  drop: number;
  shift: number;
  detail: number;
};

function boundsNow(): Bounds {
  const available = typeof window === "undefined" ? CARD_W : Math.min(CARD_W, window.innerWidth - 112);
  return { pillW: Math.min(PILL_W, available), cardW: available, pillH: PILL_H, cardH: CARD_H };
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function lerp(from: number, to: number, t: number) {
  return from + (to - from) * t;
}

function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

function easeOutBack(t: number) {
  const c1 = 1.25;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

function frameAt(t: number, bounds: Bounds): Frame {
  const grow = easeOutBack(clamp01(t));
  const bridge = Math.sin(clamp01(t) * Math.PI);
  const detail = t < 0.62 ? 0 : easeOutCubic((t - 0.62) / 0.38);
  return {
    width: lerp(bounds.pillW, bounds.cardW, grow),
    height: lerp(bounds.pillH, bounds.cardH, grow),
    radius: lerp(bounds.pillH / 2, 16, clamp01(t)),
    blur: bridge * 7,
    drop: bridge,
    shift: (1 - clamp01(t)) * 18,
    detail,
  };
}

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function subscribeMotion(listener: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, reducedMotion, () => false);
}

export function GooeyToaster() {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (items.length === 0) return null;
  const topId = items[items.length - 1]?.id;
  return (
    <div className="gooey-host">
      {items.map((item) => (
        <GooeyNoticeCard key={item.id} notice={item} escape={item.id === topId} onDismiss={() => dismissGooeyNotice(item.id)} />
      ))}
    </div>
  );
}

function GooeyNoticeCard({
  notice,
  escape,
  onDismiss,
}: {
  notice: Notice;
  escape: boolean;
  onDismiss: () => void;
}) {
  const reduced = useReducedMotion();
  const bounds = useState(boundsNow)[0];
  const line = useState(() => noticeExpiryLine(notice.expiresAt, Date.now()))[0];
  const message = `${notice.title}. ${line}.`;
  const [spoken, setSpoken] = useState("");
  const [settled, setSettled] = useState(reduced);
  const [leaving, setLeaving] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  const shapesRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLParagraphElement>(null);
  const blurRef = useRef<SVGFEGaussianBlurElement>(null);
  const frameRef = useRef<Frame>(reduced ? frameAt(1, bounds) : frameAt(0, bounds));
  const leavingRef = useRef(false);
  const dismissRef = useRef(onDismiss);
  const rawId = useId().replace(/:/g, "");
  const filterId = `gooey${rawId}`;
  const expired = notice.title === "Link expired";

  function paint(frame: Frame) {
    frameRef.current = frame;
    const shell = shellRef.current;
    const shapes = shapesRef.current;
    const main = mainRef.current;
    const drop = dropRef.current;
    const detail = detailRef.current;
    if (!shell || !shapes || !main || !drop || !detail) return;
    shell.style.width = `${Math.round(frame.width)}px`;
    shell.style.height = `${Math.round(frame.height)}px`;
    main.style.borderRadius = `${frame.radius}px`;
    drop.style.opacity = frame.drop > 0.04 ? "1" : "0";
    drop.style.transform = `translate(-50%, ${frame.shift}px) scale(${0.55 + frame.drop * 0.45})`;
    if (blurRef.current) blurRef.current.setAttribute("stdDeviation", frame.blur.toFixed(2));
    shapes.style.filter = frame.blur > 0.4 ? `url(#${filterId})` : "none";
    detail.style.opacity = String(frame.detail);
    detail.style.maxHeight = `${Math.round(frame.detail * 36)}px`;
    detail.style.marginTop = `${Math.round(frame.detail * 8)}px`;
  }

  useLayoutEffect(() => {
    paint(frameRef.current);
  });

  useEffect(() => {
    const id = window.setTimeout(() => setSpoken(message), 40);
    return () => window.clearTimeout(id);
  }, [message]);

  useEffect(() => {
    if (reduced) {
      const finalFrame = frameAt(1, bounds);
      frameRef.current = finalFrame;
      paint(finalFrame);
      return;
    }
    const started = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      if (leavingRef.current || reducedMotion()) {
        const finalFrame = frameAt(1, bounds);
        frameRef.current = finalFrame;
        paint(finalFrame);
        setSettled(true);
        return;
      }
      const elapsed = now - started;
      if (elapsed < HOLD_MS) {
        paint(frameAt(0, bounds));
        raf = window.requestAnimationFrame(tick);
        return;
      }
      const t = Math.min(1, (elapsed - HOLD_MS) / MORPH_MS);
      paint(frameAt(t, bounds));
      if (t < 1) {
        raf = window.requestAnimationFrame(tick);
        return;
      }
      setSettled(true);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
    // paint closes over filterId, which is stable for this card.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, bounds]);

  function requestDismiss() {
    if (leavingRef.current) return;
    leavingRef.current = true;
    if (reducedMotion()) {
      dismissRef.current();
      return;
    }
    const shell = shellRef.current;
    if (shell) shell.style.transition = "opacity 160ms ease";
    setLeaving(true);
    window.requestAnimationFrame(() => {
      if (shellRef.current) shellRef.current.style.opacity = "0";
    });
    window.setTimeout(() => dismissRef.current(), LEAVE_MS);
  }

  const requestDismissRef = useRef(requestDismiss);

  useEffect(() => {
    dismissRef.current = onDismiss;
    requestDismissRef.current = requestDismiss;
  });

  useEffect(() => {
    if (!escape) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector("[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox']")) return;
      event.preventDefault();
      requestDismissRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [escape]);

  const lifetime = (reduced ? 0 : HOLD_MS + MORPH_MS) + READ_MS;
  const remaining = useRef(lifetime);
  const replaySeen = useRef(notice.replay);
  const paused = useRef(false);
  const [, bump] = useState(0);

  useEffect(() => {
    if (notice.replay !== replaySeen.current) {
      replaySeen.current = notice.replay;
      remaining.current = lifetime;
    }
    if (paused.current || leaving) return;
    const started = performance.now();
    const timer = window.setTimeout(() => requestDismissRef.current(), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - started));
    };
  }, [notice.replay, leaving, lifetime, bump]);

  function setPaused(next: boolean) {
    if (paused.current === next) return;
    paused.current = next;
    bump((value) => value + 1);
  }

  return (
    <div
      ref={shellRef}
      className="gooey-notice"
      data-settled={settled ? "true" : "false"}
      data-leaving={leaving ? "true" : "false"}
      data-reduced={reduced ? "true" : "false"}
      data-gooey-notice={notice.title}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) setPaused(false);
      }}
    >
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {spoken}
      </div>
      <svg className="gooey-notice-defs" aria-hidden="true">
        <filter id={filterId} x="-45%" y="-45%" width="190%" height="190%" colorInterpolationFilters="sRGB">
          <feGaussianBlur ref={blurRef} in="SourceGraphic" stdDeviation="0" result="blur" />
          <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" />
        </filter>
      </svg>
      <div ref={shapesRef} className="gooey-notice-shapes" aria-hidden="true">
        <div ref={mainRef} className="gooey-notice-main" />
        <div ref={dropRef} className="gooey-notice-drop" />
      </div>
      <div className="gooey-notice-body" aria-hidden="true">
        <div className="gooey-notice-row">
          {expired ? <ClockIcon className="size-4 shrink-0" /> : <CheckIcon className="size-4 shrink-0 text-success" />}
          <p className="min-w-0 flex-1 truncate text-sm font-medium">{notice.title}</p>
        </div>
        <p ref={detailRef} className="gooey-notice-detail" data-gooey-detail="">
          {line}
        </p>
      </div>
      <button type="button" className="gooey-notice-dismiss" aria-label={`Dismiss ${notice.title}`} onClick={requestDismiss}>
        <XIcon className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
