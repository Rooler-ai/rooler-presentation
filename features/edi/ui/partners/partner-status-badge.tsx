import type { EdiPartnerStatus } from "@/shared/api/generated/models";
import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";

import { PARTNER_STATUS_ACCENTS, PARTNER_STATUS_LABELS } from "../../model/status-labels";

export function PartnerStatusBadge({ status }: { status: EdiPartnerStatus }) {
  return (
    <Badge variant="outline" className={cn(PARTNER_STATUS_ACCENTS[status])}>
      {PARTNER_STATUS_LABELS[status]}
    </Badge>
  );
}
