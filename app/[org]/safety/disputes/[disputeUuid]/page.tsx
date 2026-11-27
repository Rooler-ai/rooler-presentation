"use client";

import { useParams, useSearchParams } from "next/navigation";

import { DisputeDetailPage } from "@/features/safety-disputes";
import { SafetyRecordPage } from "@/entities/safety";
import { sanitizeFromParam } from "@/shared/lib";

export default function SafetyDisputeRoute() {
  const params = useParams<{ disputeUuid: string }>();
  const searchParams = useSearchParams();
  // Opened from elsewhere with `?from=` → the back arrow returns there.
  const from = sanitizeFromParam(searchParams.get("from"));

  return (
    <SafetyRecordPage>
      <DisputeDetailPage uuid={params.disputeUuid} backHref={from ?? `/safety/disputes`} />
    </SafetyRecordPage>
  );
}
