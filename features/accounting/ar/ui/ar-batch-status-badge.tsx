import {
  CheckCircle,
  Circle,
  Clock,
  Loader,
  Send,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";

import type { ArBatchStatus } from "@/shared/api/generated/models";
import { ArBatchStatusLabel } from "./ar-batch-posting-stream-dots";

type ArBatchStatusAccent = { icon: LucideIcon; text: string; cssVar: string };

/**
 * Figma renders every batch status as the same white chip — only the label colour and
 * icon change. Orange = still moving, blue = with the factor, green = settled, red =
 * needs attention (`delivery_failed` has no Figma design; destructive matches its meaning).
 * The same accent rings the selected batch card, so both read from here.
 */
const AR_BATCH_STATUS_ACCENT: Record<ArBatchStatus, ArBatchStatusAccent> = {
  pending: { icon: Clock, text: "text-accent-orange", cssVar: "var(--accent-orange)" },
  posting: { icon: Loader, text: "text-accent-orange", cssVar: "var(--accent-orange)" },
  posted: { icon: Send, text: "text-accent-blue", cssVar: "var(--accent-blue)" },
  delivery_failed: { icon: TriangleAlert, text: "text-destructive", cssVar: "var(--destructive)" },
  paid: { icon: CheckCircle, text: "text-accent-green", cssVar: "var(--accent-green)" },
};

/**
 * Backend has been observed shipping statuses outside the OpenAPI enum
 * (see prod refactor.rooler.ai crash 2026-07-17). Rather than take the
 * whole AR page down, fall back to a neutral chip that surfaces the raw
 * value so the deviation is visible instead of hidden.
 */
const AR_BATCH_STATUS_ACCENT_FALLBACK: ArBatchStatusAccent = {
  icon: Circle,
  text: "text-label-tertiary",
  cssVar: "var(--label-tertiary)",
};

const getArBatchStatusAccent = (status: ArBatchStatus): ArBatchStatusAccent =>
  AR_BATCH_STATUS_ACCENT[status] ?? AR_BATCH_STATUS_ACCENT_FALLBACK;

/**
 * The accent Figma rings the *selected* batch card with — it tracks the status (orange
 * while the batch is moving, green once paid). Returned as a `var(...)` for an inline
 * `box-shadow`: Tailwind arbitrary values must be static, and this one is per-row.
 */
export const getArBatchStatusAccentVar = (status: ArBatchStatus): string =>
  getArBatchStatusAccent(status).cssVar;

export interface ArBatchStatusBadgeProps {
  status: ArBatchStatus;
  /** Animate the trailing dots while a posting SSE stream is live for this batch. */
  showPostingDots?: boolean;
  className?: string;
}

/** Status chip: coloured label + matching icon, on a white `border-line` chip. */
export function ArBatchStatusBadge({
  status,
  showPostingDots = false,
  className,
}: ArBatchStatusBadgeProps) {
  const { icon: Icon, text } = getArBatchStatusAccent(status);

  return (
    <Badge
      variant="outline"
      aria-busy={showPostingDots}
      className={cn(
        "h-6 gap-1 rounded-lg border-line bg-surface px-1.5 py-1 text-xs font-medium",
        text,
        className,
      )}
    >
      <ArBatchStatusLabel status={status} showPostingDots={showPostingDots} />
      <Icon className="size-3.5 shrink-0" aria-hidden />
    </Badge>
  );
}
