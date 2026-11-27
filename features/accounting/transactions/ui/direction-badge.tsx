import { Badge } from "@/shared/ui/components/badge";
import type { TransactionDirection } from "@/shared/api/generated/models";

import { TRANSACTION_DIRECTION_CONFIG } from "../model/direction-config";

/** Outline status-style badge for a transaction's money flow direction. */
export function DirectionBadge({ direction }: { direction: TransactionDirection }) {
  const { label, className, icon: Icon } = TRANSACTION_DIRECTION_CONFIG[direction];

  return (
    <Badge
      variant="outline"
      className={`h-5 shrink-0 rounded-md px-1.5 text-[10px] font-semibold uppercase tracking-wide ${className}`}
    >
      <Icon className="mr-1 h-3 w-3" />
      {label}
    </Badge>
  );
}
