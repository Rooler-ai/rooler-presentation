import { cn } from "@/shared/lib/cn";
import { safetyBasicMeta } from "../model/basics";

/** An 8×8 square in the BASIC's colour (the boards' "dot"). */
export function BasicDot({ basic, className }: { basic: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("size-2 shrink-0 rounded-[2px]", safetyBasicMeta(basic).dotClass, className)}
    />
  );
}
