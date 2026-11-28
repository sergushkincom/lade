import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="currentColor" />
      <path fill="#fff" d="M6 6h8v12h12v8H6z" />
      <rect x="14" y="6" width="12" height="12" fill="#fff" />
      <rect x="17" y="8.5" width="6.5" height="6.5" rx="1" fill="currentColor" />
    </svg>
  );
}

export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-foreground", className)}>
      <LogoMark className={cn("size-7 text-primary", markClassName)} />
      <span className="text-[1.35rem] leading-none font-semibold tracking-[-0.045em]">lade</span>
    </span>
  );
}
