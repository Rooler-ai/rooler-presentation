import type { PevRequestRead } from "@/shared/api/generated/models";

import type { PevSignedRelease } from "../../../../lib/pev-release";
import { PevEmployerHead, PevStatusPill } from "./pev-employer-head";
import { PevReleasePill } from "./pev-release-pill";

/**
 * An employer with nothing left to act on (Figma 5602:84908): the name, the
 * job line with the backend's reason (wrapped at 560px, as the frame does),
 * and the grey pill under it — "Not needed", or "Cancelled" for a request
 * called off (not a DOT employer after all, a duplicate); the backend's
 * `chip_text` either way. A release the driver signed naming the employer
 * before the request was called off stays downloadable.
 */
export function PevNotNeededCard({
  candidateUuid,
  request,
  release,
}: {
  candidateUuid: string;
  request: PevRequestRead;
  release?: PevSignedRelease;
}) {
  return (
    <section className="flex flex-col gap-2 bg-surface p-3">
      <PevEmployerHead
        request={request}
        jobClassName="max-w-140"
        aside={
          release ? (
            <PevReleasePill
              candidateUuid={candidateUuid}
              employerName={request.employer_name}
              release={release}
            />
          ) : undefined
        }
      />
      <PevStatusPill
        request={{
          ...request,
          chip_text:
            request.chip_text || (request.status === "cancelled" ? "Cancelled" : "Not needed"),
          chip_tone: request.chip_tone || "grey",
        }}
        className="self-start"
      />
    </section>
  );
}
