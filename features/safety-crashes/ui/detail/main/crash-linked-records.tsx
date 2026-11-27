"use client";

import { useMemo } from "react";

import { SafetyLinkTiles, SafetyMainPanel } from "@/entities/safety";
import type { CrashDetail } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { useCrashDisputeQuery } from "../../../hooks/use-crash-queries";
import { crashLinkTiles } from "../../../lib/crash-main";

/**
 * Linked records (Figma 6159:96886) on the record kit's tiles, beside
 * Preventability: the crash file page, the claim (or Open a claim), the police
 * report — amber while it isn't on file — the dispute (`dataqs:read`) and the
 * truck · trailer · load with the drivers.
 */
export function CrashLinkedRecords({
  crash,
  fileHref,
}: {
  crash: CrashDetail;
  /** The crash file page (`/safety/crashes/{uuid}/file`); null → no tile. */
  fileHref: string | null;
}) {
  const canOpenClaim = useCan(PERMISSIONS.CLAIM_CREATE);
  const canReadDisputes = useCan(PERMISSIONS.DATAQS_READ);
  const dispute = useCrashDisputeQuery(crash.uuid);
  const tiles = useMemo(
    () => crashLinkTiles(crash, dispute.data, { fileHref, canOpenClaim }),
    [crash, dispute.data, fileHref, canOpenClaim],
  );

  return (
    <SafetyMainPanel name="safety-crash-links" title="Linked records" grow>
      <SafetyLinkTiles
        tiles={tiles}
        loading={canReadDisputes && dispute.isPending}
        emptyText="Nothing linked to this crash."
        error={dispute.isError ? "Couldn’t load the crash’s dispute." : null}
      />
    </SafetyMainPanel>
  );
}
