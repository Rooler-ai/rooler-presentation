import type { EdiTenderStatus } from "@/shared/api/generated/models";
import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";

import { TENDER_STATUS_ACCENTS, TENDER_STATUS_LABELS } from "../../model/status-labels";

export function TenderStatusBadge({ status }: { status: EdiTenderStatus }) {
  return (
    <Badge variant="outline" className={cn(TENDER_STATUS_ACCENTS[status])}>
      {TENDER_STATUS_LABELS[status]}
    </Badge>
  );
}
