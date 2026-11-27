"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";
import { IconFile06 } from "@/shared/ui/icons";

import { useDownloadSignedConsentDocument } from "../../../../hooks/use-candidate-consents";
import { pevReleaseFilename, type PevSignedRelease } from "../../../../lib/pev-release";
import { PevIconPill } from "./pev-icon-pill";

/**
 * "Download signed release": the release the driver signed naming this
 * employer (49 CFR 391.23 / 40.321(b)) — or the blanket one it went out
 * under — as its own signed PDF. A read: shown on hired and read-only cases
 * too. The section passes the request's own `release` reference once it's
 * signed; without `hiring_consent:read` (the download's permission) there is
 * no pill.
 */
export function PevReleasePill({
  candidateUuid,
  employerName,
  release,
}: {
  candidateUuid: string;
  employerName: string;
  release: PevSignedRelease | undefined;
}) {
  const canDownload = useCan(PERMISSIONS.HIRING_CONSENT_READ);
  const download = useDownloadSignedConsentDocument(candidateUuid);
  if (!release || !canDownload) return null;

  return (
    <PevIconPill
      icon={IconFile06}
      label={
        release.blanket
          ? "Download signed release (covers all employers)"
          : "Download signed release"
      }
      pending={download.isPending}
      onClick={() =>
        download.mutate(
          {
            requestUuid: release.requestUuid,
            docKey: release.docKey,
            filename: pevReleaseFilename(employerName, release),
          },
          { onError: (error) => showApiErrorToast(error, "Could not download the signed release") },
        )
      }
    />
  );
}
