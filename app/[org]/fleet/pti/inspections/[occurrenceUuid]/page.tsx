"use client";

import { Suspense, use } from "react";

import { PtiOccurrenceDetailView } from "@/features/fleet-pti";

export default function PtiOccurrenceDetailPage({
  params,
}: {
  params: Promise<{ occurrenceUuid: string }>;
}) {
  const { occurrenceUuid } = use(params);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Suspense fallback={<div>Loading…</div>}>
        {/* App-relative path: the view scopes its links itself. */}
        <PtiOccurrenceDetailView
          occurrenceUuid={occurrenceUuid}
          basePath="/fleet/pti/inspections"
        />
      </Suspense>
    </div>
  );
}
