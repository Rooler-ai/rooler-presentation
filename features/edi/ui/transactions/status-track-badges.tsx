import type {
  EdiAcknowledgmentStatus,
  EdiDeliveryStatus,
  EdiProcessingStatus,
  EdiValidationStatus,
} from "@/shared/api/generated/models";
import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";

import {
  ACKNOWLEDGMENT_STATUS_ACCENTS,
  ACKNOWLEDGMENT_STATUS_LABELS,
  DELIVERY_STATUS_ACCENTS,
  DELIVERY_STATUS_LABELS,
  PROCESSING_STATUS_ACCENTS,
  PROCESSING_STATUS_LABELS,
  VALIDATION_STATUS_ACCENTS,
  VALIDATION_STATUS_LABELS,
} from "../../model/status-labels";

export interface StatusTrackBadgesProps {
  validationStatus: EdiValidationStatus | null | undefined;
  deliveryStatus: EdiDeliveryStatus | null | undefined;
  acknowledgmentStatus: EdiAcknowledgmentStatus | null | undefined;
  processingStatus: EdiProcessingStatus;
  /** Row cells want a tight wrap; the detail panel wants breathing room. */
  size?: "sm" | "default";
}

/**
 * The four independent status tracks, always rendered separately — a FAILED
 * delivery next to an ACCEPTED acknowledgment is a legal state, so collapsing
 * these into one pill would hide the only information that makes a failure
 * diagnosable.
 */
export function StatusTrackBadges({
  validationStatus,
  deliveryStatus,
  acknowledgmentStatus,
  processingStatus,
  size = "default",
}: StatusTrackBadgesProps) {
  const badgeClass = size === "sm" ? "text-[11px] px-1.5 py-0" : undefined;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge
        variant="outline"
        className={cn(
          badgeClass,
          validationStatus ? VALIDATION_STATUS_ACCENTS[validationStatus] : undefined,
        )}
        title="Validation"
      >
        {validationStatus ? VALIDATION_STATUS_LABELS[validationStatus] : "—"}
      </Badge>
      <Badge
        variant="outline"
        className={cn(
          badgeClass,
          deliveryStatus ? DELIVERY_STATUS_ACCENTS[deliveryStatus] : undefined,
        )}
        title="Delivery"
      >
        {deliveryStatus ? DELIVERY_STATUS_LABELS[deliveryStatus] : "—"}
      </Badge>
      <Badge
        variant="outline"
        className={cn(
          badgeClass,
          acknowledgmentStatus ? ACKNOWLEDGMENT_STATUS_ACCENTS[acknowledgmentStatus] : undefined,
        )}
        title="Acknowledgment"
      >
        {acknowledgmentStatus ? ACKNOWLEDGMENT_STATUS_LABELS[acknowledgmentStatus] : "—"}
      </Badge>
      <Badge
        variant="outline"
        className={cn(badgeClass, PROCESSING_STATUS_ACCENTS[processingStatus])}
        title="Processing (ours)"
      >
        {PROCESSING_STATUS_LABELS[processingStatus]}
      </Badge>
    </div>
  );
}
