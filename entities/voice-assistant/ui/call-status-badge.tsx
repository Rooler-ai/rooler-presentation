"use client";

import { OutlineStatusBadge } from "@/shared/ui/outline-status-badge";
import { cn } from "@/shared/lib/cn";

import { getCallStatusInfo } from "../model/call-status-config";

export interface CallStatusBadgeProps {
  status: string;
  wide?: boolean;
  className?: string;
}

/** A voice call's status as the design-refresh outline pill, coloured per status. */
export function CallStatusBadge({ status, wide = true, className }: CallStatusBadgeProps) {
  const info = getCallStatusInfo(status);
  return (
    <OutlineStatusBadge label={info.label} wide={wide} className={cn(info.textClass, className)} />
  );
}
