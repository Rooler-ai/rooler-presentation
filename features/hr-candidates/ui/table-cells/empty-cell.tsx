import { cn } from "@/shared/lib/cn";

/** The candidates table's empty value: a muted dash in the cell's text size. */
export function EmptyCell({ className }: { className?: string }) {
  return <span className={cn("text-sm text-label-tertiary", className)}>—</span>;
}
