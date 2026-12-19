import { useId } from "react";

import { expiryLeft, formatDay, type ExpiryLeft } from "@/lib/transfers/format";
import { cn } from "@/lib/utils";

const toneLabel: Record<ExpiryLeft["tone"], string> = {
  open: "text-muted-foreground",
  last: "font-medium text-primary-ink",
  expired: "font-medium text-foreground",
};

const toneFill: Record<ExpiryLeft["tone"], string> = {
  open: "bg-foreground",
  last: "bg-primary",
  expired: "bg-foreground",
};

export function ExpiryMeter({
  expiresAt,
  createdAt,
  now,
  closed = false,
  className,
}: {
  expiresAt: string;
  createdAt?: string;
  now: number | null;
  closed?: boolean;
  className?: string;
}) {
  const labelId = useId();
  if (now === null && !closed) {
    return (
      <div className={cn("flex min-w-0 flex-col gap-1", className)}>
        <span className="text-xs text-muted-foreground">Checking expiry</span>
        <div className="h-1 rounded-full bg-track dark:bg-dash" />
      </div>
    );
  }

  const state =
    closed || now === null
      ? { label: "Expired", tone: "expired" as const, ratio: 0 }
      : expiryLeft(expiresAt, now, createdAt);
  const when = dayLabel(expiresAt);
  const spoken = when && state.tone !== "expired" ? `${state.label}, ${when}` : state.label;
  const visual = state.ratio <= 0 ? 0 : Math.max(state.ratio, 0.02);

  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)} title={when ? `${state.label} · ${when}` : state.label}>
      <span id={labelId} className={cn("text-xs whitespace-nowrap tabular-nums", toneLabel[state.tone])}>
        {state.label}
      </span>
      <div
        className="h-1 overflow-hidden rounded-full bg-track dark:bg-dash"
        role="meter"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(state.ratio * 100)}
        aria-valuetext={spoken}
      >
        <div className={cn("expiry-meter-fill h-full rounded-full", toneFill[state.tone])} style={{ width: `${visual * 100}%` }} />
      </div>
    </div>
  );
}

function dayLabel(iso: string) {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return null;
  return formatDay(iso);
}
