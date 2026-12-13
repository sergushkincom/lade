import { cn } from "@/lib/utils";

export function DemoNote({ className }: { className?: string }) {
  return <p className={cn("text-xs text-muted-foreground", className)}>Demo. Files never leave this browser.</p>;
}
