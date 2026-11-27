"use client";

import type { TrailerRead } from "@/shared/api/generated/models";

import {
  useTrailerCurrentAssignmentQuery,
  useTrailerTelematicsQuery,
} from "../../../hooks/use-trailer-tracking-queries";
import { TrailerAssignmentCards } from "./trailer-assignment-cards";
import { TrailerLocationTracking } from "./trailer-location-tracking";
import { TrailerStatCards } from "./trailer-stat-cards";

/**
 * Main tab of the trailer detail page (Figma 2044:164505): stats strip →
 * Location & tracking → Ownership, Assignment and Insurance cards (Insurance with
 * `fleet_insurance:read`), then Specifications.
 *
 * Every section is real now: the stats strip on
 * `POST /analytics/trailer-summary-cards`, the insurance status on
 * `GET /trailers/{uuid}/insurance/coverages`, telemetry and the assignment on
 * the trailer's own routes.
 */
export function TrailerMainTab({ trailer }: { trailer: TrailerRead }) {
  const { data: telematics } = useTrailerTelematicsQuery(trailer.uuid);
  const { data: assignment } = useTrailerCurrentAssignmentQuery(trailer.uuid);

  return (
    <div className="flex min-h-full flex-col gap-1">
      <TrailerStatCards trailerUuid={trailer.uuid} />
      <TrailerLocationTracking telematics={telematics} />
      <TrailerAssignmentCards trailer={trailer} assignment={assignment} />
    </div>
  );
}
