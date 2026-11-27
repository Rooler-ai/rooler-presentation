"use client";

import type { CarrierProfileResponse } from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconDownload01, IconShield02, IconUsers01 } from "@/shared/ui/icons";

import { useCarrierAssociationsQuery, useDownloadCarrierReportMutation } from "../../hooks";
import { formatDate, formatDot, liveStatusMessage } from "../../lib";
import type { CarrierNavigation } from "../../model";
import { CarrierWatchButton } from "../activity/carrier-watch-button";
import {
  allowedToOperateBadge,
  carrierOperationLabel,
  carrierStatusBadge,
  relatedCarriersCount,
  safetyRatingBadge,
  titleCase,
} from "./overview-format";
import { Pill } from "./overview-ui";

export interface CarrierHeaderProps extends CarrierNavigation {
  /** Digits-only USDOT number. */
  dotNumber: string;
  /** §2 profile — the shell renders the header only once it has loaded. */
  profile: CarrierProfileResponse;
}

/**
 * Carrier page header (handoff "Suggested screens" 2, pics/safety/info.png top
 * card): legal name, DOT / MC chips, registration status, the live
 * `allowed_to_operate` headline badge (or why live status is missing), safety
 * rating, the Watch button (activity group), the Report PDF and a "Related
 * carriers (N)" chip. No Share / Telegram.
 */
export function CarrierHeader({ dotNumber, profile, onOpenSection }: CarrierHeaderProps) {
  const { profile: carrier, live, live_status: liveStatus } = profile;
  const report = useDownloadCarrierReportMutation();
  const associations = useCarrierAssociationsQuery(dotNumber);
  const related = relatedCarriersCount(associations.data);

  const status = carrierStatusBadge(carrier.status);
  const allowed = live ? allowedToOperateBadge(live.allowed_to_operate) : null;
  const liveMessage = live ? null : liveStatusMessage(liveStatus);
  // Live is the right-now reading; the census copy is the fallback.
  const ratingSource = live ?? carrier;
  const rating = safetyRatingBadge(ratingSource.safety_rating);
  const operation = carrierOperationLabel(carrier.carrier_operation);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface px-6 py-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-xl font-medium text-label">{carrier.legal_name}</h2>
        {carrier.dba_name ? (
          <p className="text-sm text-label-secondary">DBA {carrier.dba_name}</p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Pill>{formatDot(carrier.dot_number)}</Pill>
        {(carrier.mc_numbers ?? []).map((mc) => (
          <Pill key={mc}>MC {mc}</Pill>
        ))}
        {status ? (
          <Pill tone={status.tone}>
            <span className="size-1.5 rounded-full bg-current" aria-hidden />
            {status.label}
          </Pill>
        ) : null}
        {allowed ? <Pill tone={allowed.tone}>{allowed.label}</Pill> : null}
        {operation ? <Pill>{operation}</Pill> : null}
        {(carrier.classifications ?? []).map((classification) => (
          <Pill key={classification}>{titleCase(classification)}</Pill>
        ))}
        {carrier.state ? (
          <span className="text-sm text-label-secondary">{carrier.state}</span>
        ) : null}
        <Pill tone={rating.tone}>
          <IconShield02 className="size-3.5" aria-hidden />
          Safety rating: {rating.label}
          {ratingSource.safety_rating && ratingSource.safety_rating_date
            ? ` · ${formatDate(ratingSource.safety_rating_date)}`
            : null}
        </Pill>
      </div>

      {liveMessage ? <p className="text-xs text-label-tertiary">{liveMessage}</p> : null}

      <div className="flex flex-wrap items-center gap-2">
        <CarrierWatchButton dotNumber={dotNumber} legalName={carrier.legal_name} />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={report.isPending}
          onClick={() => report.mutate(dotNumber)}
        >
          {report.isPending ? (
            <Spinner className="size-4" aria-hidden />
          ) : (
            <IconDownload01 className="size-4" aria-hidden />
          )}
          {report.isPending ? "Preparing report…" : "Report"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onOpenSection("associations")}
        >
          <IconUsers01 className="size-4" aria-hidden />
          {related === null
            ? "Related carriers"
            : `Related carriers (${related.toLocaleString("en-US")})`}
        </Button>
      </div>
    </div>
  );
}
