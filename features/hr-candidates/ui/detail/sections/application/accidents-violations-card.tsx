"use client";

import React, { type ReactNode } from "react";

import type {
  ApplicationAccidentEntry,
  ApplicationAccidentsSection,
  ApplicationViolationEntry,
} from "../../../../model/candidate-application";
import {
  ApplicationCard,
  ApplicationCardSkeleton,
  ApplicationEmptyLine,
  ApplicationEntryBox,
  ApplicationFieldCell,
} from "./application-card";

export interface AccidentsViolationsCardProps {
  /** The candidate's hiring case — the edit pencil needs it (left out without). */
  caseUuid?: string;
  accidents: ApplicationAccidentsSection | null;
  isLoading: boolean;
}

/**
 * An entry's header (Figma 5469:91522): the kind (5469:91571 / 5469:91594), a
 * 12px hairline, the server's "Mar 8, 2025 · Fort Worth, TX" on one semibold
 * line; the description under it; the outcome as a bordered pill on the right.
 */
const EntryHeader = ({
  kind,
  title,
  description,
  outcome,
}: {
  kind: string;
  title: string;
  description: string | null;
  outcome: string | null;
}) => (
  <>
    <div className="flex min-w-0 flex-col text-sm/5">
      <div className="flex items-center gap-2 font-semibold text-label">
        <span className="shrink-0 whitespace-nowrap">{kind}</span>
        {title ? (
          <>
            <span className="h-3 w-px shrink-0 bg-line" aria-hidden />
            <span className="truncate">{title}</span>
          </>
        ) : null}
      </div>
      {description ? <p className="font-medium text-label-secondary">{description}</p> : null}
    </div>
    {outcome ? (
      <span className="shrink-0 rounded-xl border border-line px-2 py-0.5 text-sm/5 font-medium text-label-tertiary">
        {outcome}
      </span>
    ) : null}
  </>
);

const accidentRows = (entry: ApplicationAccidentEntry): ReactNode[][] => [
  [
    <ApplicationFieldCell key="vehicle" field={{ label: "Vehicle", value: entry.vehicle }} />,
    <ApplicationFieldCell
      key="employer"
      field={{ label: "Employer at the time", value: entry.employer }}
    />,
    <ApplicationFieldCell key="injuries" field={{ label: "Injuries", value: entry.injuries }} />,
  ],
  [
    <ApplicationFieldCell
      key="fatalities"
      field={{ label: "Fatalities", value: entry.fatalities }}
    />,
    <ApplicationFieldCell
      key="hazmat"
      field={{ label: "Hazardous material spill", value: entry.hazmat_spill }}
    />,
    <ApplicationFieldCell
      key="towed"
      field={{ label: "Vehicle towed", value: entry.vehicle_towed }}
    />,
  ],
];

const violationRows = (entry: ApplicationViolationEntry): ReactNode[][] => [
  [
    <ApplicationFieldCell key="vehicle" field={{ label: "Vehicle", value: entry.vehicle }} />,
    <ApplicationFieldCell key="penalty" field={{ label: "Penalty", value: entry.penalty }} />,
    <ApplicationFieldCell
      key="points"
      field={{ label: "License points or suspension", value: entry.license_points }}
    />,
  ],
];

/**
 * "Accidents and violations" (Figma 5469:91449): the driver's own answers for
 * the past 3 years — each accident with its vehicle, employer, injuries,
 * fatalities, hazmat and tow answers, then each moving violation with its
 * vehicle, penalty and points. With none reported, the server's summary line.
 * Hidden when there is no application.
 */
export const AccidentsViolationsCard = React.memo(function AccidentsViolationsCard({
  caseUuid,
  accidents,
  isLoading,
}: AccidentsViolationsCardProps) {
  if (isLoading) return <ApplicationCardSkeleton title="Accidents and violations" rows={5} />;
  if (!accidents) return null;

  const empty = !accidents.accidents.length && !accidents.violations.length;

  return (
    <ApplicationCard
      title={accidents.label}
      editLabel="Edit accidents and violations"
      editSection="accidents_violations"
      caseUuid={caseUuid}
    >
      {empty ? (
        <ApplicationEmptyLine>
          {accidents.summary ?? "No accidents or violations listed."}
        </ApplicationEmptyLine>
      ) : (
        <div className="flex flex-col">
          {accidents.accidents.map((entry, index) => (
            <ApplicationEntryBox
              key={`accident-${index}`}
              headerClassName="items-start p-3"
              header={
                <EntryHeader
                  kind="Accident"
                  title={entry.title}
                  description={entry.description}
                  outcome={entry.preventable_label}
                />
              }
              rows={accidentRows(entry)}
            />
          ))}
          {accidents.violations.map((entry, index) => (
            <ApplicationEntryBox
              key={`violation-${index}`}
              headerClassName="items-start p-3"
              header={
                <EntryHeader
                  kind="Moving violations"
                  title={entry.title}
                  description={entry.description}
                  outcome={entry.status_label}
                />
              }
              rows={violationRows(entry)}
            />
          ))}
        </div>
      )}
    </ApplicationCard>
  );
});
