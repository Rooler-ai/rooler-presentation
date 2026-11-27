"use client";

import { formatDate } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import { IconCheckCircle, IconDownload01 } from "@/shared/ui/icons";

import { hiringPublicApi } from "../api/requests";
import type { PublicConsentPacket } from "../model/consent-packet";
import { PublicCard } from "@/shared/ui/public-page";

/** What a signed packet's link shows — right after signing and on every later visit. */
export function ConsentSignedCard({
  token,
  packet,
}: {
  token: string;
  packet: PublicConsentPacket;
}) {
  const count = packet.documents.filter((doc) => doc.accepted).length;

  return (
    <PublicCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface-card text-accent-green">
        <IconCheckCircle className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">Consent forms signed</h1>
        <p className="text-sm font-medium text-label-tertiary">
          You signed {count} document{count === 1 ? "" : "s"} on {formatDate(packet.signed_at)}.{" "}
          {packet.carrier.name} will contact you about next steps.
        </p>
      </div>
      <Button asChild variant="outline" className="rounded-xl px-3">
        <a
          href={hiringPublicApi.consents.signedPdfUrl(token)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <IconDownload01 className="size-5" />
          Download signed copy
        </a>
      </Button>
    </PublicCard>
  );
}
