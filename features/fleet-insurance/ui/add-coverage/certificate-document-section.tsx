"use client";

import { useState } from "react";

import type { ConfirmedCoverage, InsuranceDocumentDetail } from "@/shared/api/generated/models";
import { DetailPageSection } from "@/shared/ui/detail";

import { CertificateResult } from "./certificate-result";
import { CertificateReview } from "./certificate-tab";

/**
 * A certificate on the document review page (`/fleet/insurance/documents/{uuid}`):
 * no VIN lines, schedule check or match rate — the coverage lines it carries,
 * reviewed and saved exactly as on Add coverage › Upload COI. Shown once read
 * (`extracted`); once confirmed it lists what the save created and updated
 * (`confirmed_coverages`). The page's own status block covers reading and
 * unreadable.
 */
export function CertificateDocumentSection({
  doc,
  canEdit,
  onStillReading,
}: {
  doc: InsuranceDocumentDetail;
  canEdit: boolean;
  onStillReading: () => void;
}) {
  const [saved, setSaved] = useState<ConfirmedCoverage[] | null>(null);
  const confirmed = saved ?? (doc.status === "confirmed" ? (doc.confirmed_coverages ?? []) : null);
  if (doc.status !== "extracted" && !confirmed) return null;
  return (
    <DetailPageSection title="Coverages on the certificate">
      {confirmed ? (
        <CertificateResult
          coverages={confirmed}
          title={saved ? undefined : "Saved from this certificate"}
          backHref={`/fleet/insurance?tab=policies`}
        />
      ) : (
        <CertificateReview
          doc={doc}
          canEdit={canEdit}
          onSaved={setSaved}
          onStillReading={onStillReading}
        />
      )}
    </DetailPageSection>
  );
}
