"use client";

import React, { type ReactNode } from "react";

import type {
  ApplicationEmployerEntry,
  ApplicationEmploymentSection,
} from "../../../../model/candidate-application";
import {
  ApplicationCard,
  ApplicationCardSkeleton,
  ApplicationEmptyLine,
  ApplicationEntryBox,
  ApplicationFieldCell,
} from "./application-card";

export interface EmploymentHistoryCardProps {
  /** The candidate's hiring case — the edit pencil needs it (left out without). */
  caseUuid?: string;
  employment: ApplicationEmploymentSection | null;
  isLoading: boolean;
}

const yesNo = (value: boolean | null) => (value === null ? null : value ? "Yes" : "No");

/** The period line as the server prints it — "Jun 2023 – Sep 2026 · 3 yrs 3 mos". */
const Period = ({ range }: { range: string }) => (
  <span className="shrink-0 text-sm/5 font-medium text-label-tertiary">{range}</span>
);

/** The numbered chip of an employer entry: the 32px circle and the name in one pill. */
const EmployerChip = ({ number, employer }: { number: number; employer: string | null }) => (
  <span className="flex h-8 min-w-0 items-center gap-2.5 rounded-full border border-line bg-surface pr-3">
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-sm/4.75 font-semibold text-label">
      {number}
    </span>
    <span className="truncate text-sm/5 font-semibold text-label">{employer ?? "Employer"}</span>
  </span>
);

const employerRows = (entry: ApplicationEmployerEntry): ReactNode[][] => [
  [
    <ApplicationFieldCell key="position" field={{ label: "Position", value: entry.position }} />,
    <ApplicationFieldCell
      key="city"
      field={{ label: "City and state", value: entry.city_state }}
    />,
    <ApplicationFieldCell key="phone" field={{ label: "Phone", value: entry.phone }} />,
  ],
  [
    <ApplicationFieldCell
      key="reason"
      field={{ label: "Reason for leaving", value: entry.reason_for_leaving }}
    />,
    <ApplicationFieldCell
      key="fmcsrs"
      field={{ label: "Subject to FMCSRs", value: yesNo(entry.subject_to_fmcsrs) }}
    />,
    <ApplicationFieldCell
      key="dot"
      field={{
        label: "DOT drug and alcohol testing",
        value: yesNo(entry.subject_to_dot_testing),
      }}
    />,
  ],
];

/**
 * "Employment history" (Figma 5469:91217): the application's work history,
 * newest first — each employer a numbered entry with its position, city,
 * phone, reason for leaving and the two FMCSA answers; a gap between jobs an
 * entry marked with a red "!" carrying the driver's explanation. The number is the
 * entry's place in the list, gaps included, as the frame counts them (the
 * server's own `number` skips gaps). With no entries, the server's summary
 * line. Hidden when there is no application.
 */
export const EmploymentHistoryCard = React.memo(function EmploymentHistoryCard({
  caseUuid,
  employment,
  isLoading,
}: EmploymentHistoryCardProps) {
  if (isLoading) return <ApplicationCardSkeleton title="Employment history" rows={6} />;
  if (!employment) return null;

  return (
    <ApplicationCard
      title={employment.label}
      editLabel="Edit employment history"
      editSection="employment"
      caseUuid={caseUuid}
    >
      {employment.entries.length ? (
        <div className="flex flex-col">
          {employment.entries.map((entry, index) =>
            entry.type === "employer" ? (
              <ApplicationEntryBox
                key={index}
                headerClassName="items-center"
                header={
                  <>
                    <EmployerChip number={index + 1} employer={entry.title} />
                    <Period range={entry.range} />
                  </>
                }
                rows={employerRows(entry)}
              />
            ) : (
              <ApplicationEntryBox
                key={index}
                headerClassName="items-center"
                header={
                  <>
                    {/* A gap in the history (Figma 5567:82614): a red "!" where an employer's number sits. */}
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-sm/4.75 font-semibold text-accent-red"
                      role="img"
                      aria-label={entry.title}
                    >
                      !
                    </span>
                    <Period range={entry.range} />
                  </>
                }
                rows={[
                  [
                    <ApplicationFieldCell
                      key="explanation"
                      field={{ label: "Driver's explanation", value: entry.explanation }}
                    />,
                  ],
                ]}
              />
            ),
          )}
        </div>
      ) : (
        <ApplicationEmptyLine>{employment.summary}</ApplicationEmptyLine>
      )}
    </ApplicationCard>
  );
});
