"use client";

import { formatDate } from "@/shared/lib/format";
import { IconCheckCircle } from "@/shared/ui/icons";

import { PublicCard } from "@/shared/ui/public-page";

/** What a signed application's link shows — right after signing and on every later visit. */
export function ApplicationSignedCard({
  carrierName,
  signedAt,
  message,
  next,
}: {
  carrierName: string;
  signedAt?: string | null;
  /** The sign response's own words, when this visit signed. */
  message?: string;
  next?: string;
}) {
  return (
    <PublicCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface-card text-accent-green">
        <IconCheckCircle className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">
          {message ?? `Application signed and sent to ${carrierName}`}
        </h1>
        <p className="text-sm font-medium text-label-tertiary">
          {signedAt ? `You signed it on ${formatDate(signedAt)}. ` : null}
          {next ?? "A recruiter will contact you about next steps."}
        </p>
        <p className="text-sm font-medium text-label-tertiary">
          To change an answer, ask {carrierName} for a new link.
        </p>
      </div>
    </PublicCard>
  );
}
