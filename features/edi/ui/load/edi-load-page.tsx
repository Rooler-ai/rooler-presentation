"use client";

import { useLoadStatusOptionsQuery } from "../../hooks/use-load-status-options-query";
import { EdiLoadStatusPanel } from "./edi-load-status-panel";
import { EdiLoadTimeline } from "./edi-load-timeline";

export interface EdiLoadPageProps {
  loadUuid: string;
}

/**
 * `/edi/loads/{uuid}` — the send-214 + timeline surface. Lives inside the EDI
 * module rather than the real load detail page: every endpoint here is
 * `/edi/*`, so no `features/loads` import is needed and the accept→create
 * load→send-status loop is testable without touching that feature.
 */
export function EdiLoadPage({ loadUuid }: EdiLoadPageProps) {
  const { data: options } = useLoadStatusOptionsQuery(loadUuid);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 py-6">
      <div>
        <h1 className="text-xl font-medium text-label">
          {options?.shipment_id ? `Shipment ${options.shipment_id}` : "Load EDI status"}
        </h1>
        <p className="mt-1 text-sm text-label-secondary">
          Send 214 shipment-status milestones and review everything EDI has said about this load.
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-label-tertiary">
          Send status
        </h2>
        <EdiLoadStatusPanel loadUuid={loadUuid} />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-label-tertiary">
          Timeline
        </h2>
        <EdiLoadTimeline loadUuid={loadUuid} />
      </section>
    </div>
  );
}
