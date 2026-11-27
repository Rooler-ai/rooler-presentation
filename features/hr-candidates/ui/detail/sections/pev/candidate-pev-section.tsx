"use client";

import React, { useState } from "react";

import type { PevTabRead } from "@/shared/api/generated/models";
import { DataPendingNotice } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { pevSignedRelease } from "../../../../lib/pev-release";

import { PevAddEmployer } from "./pev-add-employer";
import { PevAnsweredCard } from "./pev-answered-card";
import { PevHeader } from "./pev-header";
import { PevInProgressCard } from "./pev-in-progress-card";
import { PevNotNeededCard } from "./pev-not-needed-card";

export interface CandidatePevSectionProps {
  /** The candidate — its uuid is the hiring case's, which every PEV route takes. */
  candidateUuid: string;
  pev: PevTabRead | null;
  isLoading: boolean;
  isError: boolean;
  /** `hiring_case:read` — without it the tab isn't read at all. */
  canRead: boolean;
  /** `hiring_case:update` on a case that isn't archived — every write. */
  canWrite: boolean;
  /** `drug_alcohol_result:read` — the 40.25 answers of a job under another DOT agency. */
  canReadDrugAlcohol: boolean;
  firstName: string | null | undefined;
}

const Notice = ({ title, detail }: { title: string; detail: string }) => (
  <section className="flex flex-1 flex-col bg-surface p-3">
    <DataPendingNotice title={title} detail={detail} />
  </section>
);

/**
 * The PEV tab's main column (Figma 5588:83457): white blocks 4px apart, 12px
 * padding — the head with the "add an employer" box, then a block per
 * employer: answered (12d), in progress (12e) and not needed or cancelled
 * (12f).
 *
 * An answer saved here stays in its in-progress card for the visit — the
 * tries with what was entered (Figma 5602:84732); the answered card takes
 * over on a later visit.
 *
 * Each card offers the driver's signed release for that employer from the
 * request's own `release` reference (`pevSignedRelease`).
 */
export const CandidatePevSection = React.memo(function CandidatePevSection({
  candidateUuid,
  pev,
  isLoading,
  isError,
  canRead,
  canWrite,
  canReadDrugAlcohol,
  firstName,
}: CandidatePevSectionProps) {
  const [answeredHere, setAnsweredHere] = useState<ReadonlySet<string>>(() => new Set());

  if (isLoading) {
    return (
      <section className="flex flex-col gap-2 bg-surface p-3">
        <Skeleton className="h-6 w-72" />
        <Skeleton className="h-10 w-full max-w-156" />
      </section>
    );
  }
  if (!canRead) {
    return (
      <Notice
        title="No access to previous employment verification"
        detail="Ask an admin for the hiring case read permission to see this candidate's previous employers."
      />
    );
  }
  if (isError || !pev) {
    return (
      <Notice
        title="Couldn't load previous employment verification"
        detail="Reload the page to try again."
      />
    );
  }

  const name = firstName?.trim() || "The driver";

  return (
    <>
      <section className="@container flex flex-col gap-2 bg-surface p-3">
        <PevHeader candidateUuid={candidateUuid} pev={pev} firstName={firstName} />
        {canWrite ? <PevAddEmployer candidateUuid={candidateUuid} firstName={firstName} /> : null}
      </section>
      {pev.requests.length === 0 ? (
        <Notice
          title="No previous employers yet"
          detail="They're listed from the application once the driver signs it."
        />
      ) : null}
      {pev.requests.map((request) =>
        request.answer && !answeredHere.has(request.uuid) ? (
          <PevAnsweredCard
            key={request.uuid}
            candidateUuid={candidateUuid}
            request={request}
            firstName={name}
            release={pevSignedRelease(request) ?? undefined}
          />
        ) : request.needs_request === false ||
          request.status === "not_needed" ||
          request.status === "cancelled" ? (
          <PevNotNeededCard
            key={request.uuid}
            candidateUuid={candidateUuid}
            request={request}
            release={pevSignedRelease(request) ?? undefined}
          />
        ) : (
          <PevInProgressCard
            key={request.uuid}
            candidateUuid={candidateUuid}
            request={request}
            firstName={firstName}
            canWrite={canWrite}
            canReadDrugAlcohol={canReadDrugAlcohol}
            release={pevSignedRelease(request) ?? undefined}
            onAnswered={() => setAnsweredHere((uuids) => new Set(uuids).add(request.uuid))}
          />
        ),
      )}
    </>
  );
});
