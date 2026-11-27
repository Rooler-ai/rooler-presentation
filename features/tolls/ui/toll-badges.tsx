"use client";

import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";
import type { TollTransactionRead } from "@/shared/api/generated/models";

import {
  TOLL_ATTRIBUTION_ACCENTS,
  TOLL_ATTRIBUTION_LABELS,
  TOLL_CHARGEBACK_ACCENTS,
  TOLL_CHARGEBACK_LABELS,
  tollAttributionState,
  tollChargebackState,
} from "../model/labels";

/**
 * Whether the toll is pinned to a truck — the gate on charging it. A toll with
 * no company reads "Unassigned" first: it has to be filed to a company before a
 * truck can be resolved.
 */
export function TollAttributionBadge({ toll }: { toll: TollTransactionRead }) {
  const key = tollAttributionState(toll);
  return (
    <Badge variant="outline" className={cn(TOLL_ATTRIBUTION_ACCENTS[key])}>
      {TOLL_ATTRIBUTION_LABELS[key]}
    </Badge>
  );
}

export function TollChargebackBadge({ toll }: { toll: TollTransactionRead }) {
  const state = tollChargebackState(toll);
  return (
    <Badge variant="outline" className={cn(TOLL_CHARGEBACK_ACCENTS[state])}>
      {TOLL_CHARGEBACK_LABELS[state]}
    </Badge>
  );
}
