import { safetyBasicMeta } from "@/entities/safety";
import { cn } from "@/shared/lib/cn";

/** An 8×8 square in the BASIC's colour. */
export function BasicSquare({ basic, className }: { basic: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("size-2 shrink-0 rounded-[2px]", safetyBasicMeta(basic).dotClass, className)}
    />
  );
}
