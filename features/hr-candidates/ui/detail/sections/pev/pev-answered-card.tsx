"use client";

import type { ReactNode } from "react";

import type { PevRequestRead } from "@/shared/api/generated/models";
import { downloadStoredFile } from "@/shared/lib/download-file";
import { showApiErrorToast } from "@/shared/ui";
import { IconDownload01 } from "@/shared/ui/icons";

import {
  pevAccidentsLine,
  pevAnsweredByLine,
  pevDrugAlcoholLine,
  pevRequestSentLine,
} from "../../../../lib/pev-lines";
import type { PevSignedRelease } from "../../../../lib/pev-release";
import { PevEmployerHead, PevStatusPill } from "./pev-employer-head";
import { PevIconPill } from "./pev-icon-pill";
import { PevReleasePill } from "./pev-release-pill";

/** "… · matches" — and a difference in orange, since it opens a review. */
const withMatch = (value: string | null | undefined, match: string | null | undefined) => {
  if (!value) return null;
  if (match === "matches") return `${value} · matches`;
  if (match === "differs")
    return (
      <>
        {value} · <span className="text-accent-orange">differs from the application</span>
      </>
    );
  return value;
};

const Cell = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className="flex min-w-0 flex-col gap-0.5 p-3">
    <span className="text-xs/4.5 font-medium text-label-secondary">{label}</span>
    <span className="text-sm/5 font-medium break-words text-label">{value ?? "—"}</span>
  </div>
);

/**
 * An employer that answered (Figma 5588:83568): the head with the green
 * status pill and the written answer's download, then a 16px-radius grid of
 * what came back — Dates employed and Position against the application,
 * Accidents in the last 3 years, Drug and alcohol history, Answered by,
 * Request sent — three cells a row from 576px, one under the other on
 * a narrower one. Drug and alcohol history is the Clearinghouse line, or the
 * 40.25 answers of a job under another DOT agency (restricted to the drug and
 * alcohol program contact); Answered by is staff's words or the responder on
 * the employer's own answer page.
 *
 * The written answer's download goes through the file's signed storage link
 * (`downloadStoredFile`); the backend leaves `response_file_uuid` out of a
 * restricted answer for a reader without `drug_alcohol_result:read`.
 */
export function PevAnsweredCard({
  candidateUuid,
  request,
  firstName,
  release,
}: {
  candidateUuid: string;
  request: PevRequestRead;
  firstName: string;
  /** The signed release naming this employer (or the blanket one it went under), when found. */
  release?: PevSignedRelease;
}) {
  const answer = request.answer ?? {};
  const fileUuid = request.response_file_uuid;

  const rows: { label: string; value: ReactNode }[][] = [
    [
      { label: "Dates employed", value: withMatch(answer.dates_confirmed, answer.dates_match) },
      { label: "Position", value: withMatch(answer.position_confirmed, answer.position_match) },
      { label: "Accidents in the last 3 years", value: pevAccidentsLine(answer, firstName) },
    ],
    [
      { label: "Drug and alcohol history", value: pevDrugAlcoholLine(request) },
      { label: "Answered by", value: pevAnsweredByLine(answer) },
      { label: "Request sent", value: pevRequestSentLine(request) },
    ],
  ];

  return (
    <section className="@container flex flex-col gap-2 bg-surface p-3">
      <PevEmployerHead
        request={request}
        className="gap-0.5"
        aside={
          <>
            <PevStatusPill request={request} />
            {fileUuid ? (
              <PevIconPill
                icon={IconDownload01}
                label={`Download ${request.employer_name}'s answer`}
                onClick={() =>
                  void downloadStoredFile(fileUuid).catch((error: unknown) =>
                    showApiErrorToast(error, "Could not download the answer"),
                  )
                }
              />
            ) : null}
            <PevReleasePill
              candidateUuid={candidateUuid}
              employerName={request.employer_name}
              release={release}
            />
          </>
        }
      />
      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
        {rows.map((cells, index) => (
          <div
            key={index}
            className="grid grid-cols-1 divide-y divide-line @xl:grid-cols-3 @xl:divide-x @xl:divide-y-0"
          >
            {cells.map((cell) => (
              <Cell key={cell.label} label={cell.label} value={cell.value} />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
