"use client";

import type { ReactNode } from "react";

import type { ExternalToolCallRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/format";
import { formatRelativeDayTime } from "@/shared/lib/format-relative-day-time";
import { OutlineStatusBadge } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import {
  externalCallClient,
  externalCallOutcome,
  externalCallType,
  type BadgeTone,
} from "../../model/calls";

/** Badge tone → the label colour token on the outline pill. Never a raw colour. */
const TONE_TEXT_CLASS: Record<BadgeTone, string> = {
  neutral: "text-label-secondary",
  blue: "text-accent-blue",
  amber: "text-accent-orange",
  green: "text-accent-green",
  red: "text-accent-red",
};

/** Plain text with a hover tooltip; renders the text alone without one. */
function WithTooltip({ tip, children }: { tip?: string; children: ReactNode }) {
  if (!tip) return <>{children}</>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex min-w-0 cursor-default">{children}</span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{tip}</TooltipContent>
    </Tooltip>
  );
}

/** "Today, 11:40 AM" with the exact timestamp on hover. */
export function CallWhen({ createdAt }: { createdAt: string }) {
  return (
    <WithTooltip tip={formatDateTime(createdAt)}>
      <span className="truncate">{formatRelativeDayTime(createdAt)}</span>
    </WithTooltip>
  );
}

/** Spec §3.4 "From": the client's name, a guess from its id, or "Other app" (id on hover). */
export function CallFrom({
  call,
}: {
  call: Pick<ExternalToolCallRead, "client_id" | "client_name">;
}) {
  const client = externalCallClient(call);
  return (
    <WithTooltip tip={client.title}>
      <span className="truncate">{client.label}</span>
    </WithTooltip>
  );
}

/** Read (neutral) · Change (blue) · Sensitive (amber). */
export function CallTypeBadge({ call }: { call: Pick<ExternalToolCallRead, "kind" | "risky"> }) {
  const type = externalCallType(call);
  return <OutlineStatusBadge label={type.label} className={TONE_TEXT_CLASS[type.tone]} />;
}

/** Done · Refused · Blocked · Error, with what it means on hover. */
export function CallOutcomeBadge({ outcome, className }: { outcome: string; className?: string }) {
  const badge = externalCallOutcome(outcome);
  return (
    <WithTooltip tip={badge.meaning}>
      <OutlineStatusBadge
        label={badge.label}
        className={cn(TONE_TEXT_CLASS[badge.tone], className)}
      />
    </WithTooltip>
  );
}
