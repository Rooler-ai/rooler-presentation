import { SafetyPill } from "@/entities/safety";
import { cn } from "@/shared/lib/cn";

import { reviewStatusTone } from "../model/review";

/**
 * Rooler's review status as a pill: the server's `status_label`, coloured by
 * `review_status` (purple / amber / green / grey, handoff 10).
 */
export function EventStatusChip({
  status,
  label,
  className,
}: {
  status: string;
  label: string;
  className?: string;
}) {
  return (
    <SafetyPill tone={reviewStatusTone(status)} className={cn("max-w-full truncate", className)}>
      {label}
    </SafetyPill>
  );
}
