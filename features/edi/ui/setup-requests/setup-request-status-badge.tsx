import type { EdiSetupRequestStatus } from "@/shared/api/generated/models";
import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";

import {
  SETUP_REQUEST_STATUS_ACCENTS,
  SETUP_REQUEST_STATUS_LABELS,
} from "../../model/status-labels";

export function SetupRequestStatusBadge({ status }: { status: EdiSetupRequestStatus }) {
  return (
    <Badge variant="outline" className={cn(SETUP_REQUEST_STATUS_ACCENTS[status])}>
      {SETUP_REQUEST_STATUS_LABELS[status]}
    </Badge>
  );
}
