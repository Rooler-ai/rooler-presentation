import type { EdiRelationshipStatus } from "@/shared/api/generated/models";
import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";

import { RELATIONSHIP_STATUS_ACCENTS, RELATIONSHIP_STATUS_LABELS } from "../../model/status-labels";

export function RelationshipStatusBadge({ status }: { status: EdiRelationshipStatus }) {
  return (
    <Badge variant="outline" className={cn(RELATIONSHIP_STATUS_ACCENTS[status])}>
      {RELATIONSHIP_STATUS_LABELS[status]}
    </Badge>
  );
}
