"use client";

import React from "react";

import { cn } from "@/shared/lib/cn";
import { formatMiles } from "@/shared/lib/format";
import { GridTable, gridTableHeadCellClass } from "@/shared/ui";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";

import type { ApplicationExperienceCardData } from "../../../../model/candidate-application";
import { ApplicationCard, ApplicationCardSkeleton, ApplicationFieldCell } from "./application-card";

export interface DrivingExperienceCardProps {
  /** The candidate's hiring case — the edit pencil needs it (left out without). */
  caseUuid?: string;
  experience: ApplicationExperienceCardData | null;
  /** The application holds these answers — without it an empty field reads "--". */
  answered: boolean;
  isLoading: boolean;
}

const COLUMNS = [
  { label: "Class of equipment" },
  { label: "Trailer types" },
  { label: "Years" },
  { label: "Approx. miles", align: "right" as const },
];

/** Body cells: 14/20 medium on 16px insets, the row as tall as its content (Figma 5469:91745). */
const CELL_CLASS = "px-4 py-4 text-sm/5 font-medium text-label";

/** A 24px chip of the "Trailer types pulled" summary (Figma 5469:91845). */
const TrailerChip = ({ children }: { children: string }) => (
  <span className="inline-flex h-6 items-center rounded-xl border border-line bg-surface-card px-2 text-xs/4.5 font-medium text-label-tertiary">
    {children}
  </span>
);

/**
 * "Driving experience" (Figma 5469:91598): the application's equipment
 * table — class, trailer types, years (with the server's note under them —
 * "Apr 2020 – Sep 2026, from work history") and approximate miles per class,
 * a class never driven marked so — and under it the summary row: total
 * miles, the trailer types pulled as chips, years with a CDL and the driving
 * jobs in the work history. With no application the table is left out and
 * the summary row stands alone, the candidate record's experience years in
 * "Years with CDL" (`candidateDrivingExperience`). Hidden when there is
 * nothing at all.
 */
export const DrivingExperienceCard = React.memo(function DrivingExperienceCard({
  caseUuid,
  experience,
  answered,
  isLoading,
}: DrivingExperienceCardProps) {
  if (isLoading) return <ApplicationCardSkeleton title="Driving experience" rows={5} />;
  if (!experience) return null;

  return (
    <ApplicationCard
      title={experience.label}
      editLabel="Edit driving experience"
      editSection="experience"
      caseUuid={caseUuid}
    >
      <div className="flex flex-col">
        {experience.rows.length ? (
          <GridTable className="rounded-2xl bg-surface">
            <TableHeader>
              <TableRow>
                {COLUMNS.map((column) => (
                  <TableHead
                    key={column.label}
                    className={cn(
                      gridTableHeadCellClass,
                      "w-1/4",
                      column.align === "right" && "text-right",
                    )}
                  >
                    {column.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {experience.rows.map((row) => (
                <TableRow key={row.equipment_class}>
                  <TableCell className={CELL_CLASS}>{row.label}</TableCell>
                  <TableCell className={CELL_CLASS}>
                    {row.trailer_types.length ? row.trailer_types.join(", ") : "--"}
                  </TableCell>
                  <TableCell className={CELL_CLASS}>
                    {row.not_driven ? (
                      <span className="text-label-secondary">{row.years_note ?? "Not driven"}</span>
                    ) : (
                      <span className="flex flex-col">
                        <span>{row.years}</span>
                        {row.years_note ? (
                          <span className="text-label-secondary">{row.years_note}</span>
                        ) : null}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className={cn(CELL_CLASS, "text-right")}>
                    {row.not_driven ? "-" : formatMiles(row.approx_miles)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </GridTable>
        ) : null}

        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="grid divide-y divide-line md:grid-cols-4 md:divide-x md:divide-y-0">
            <ApplicationFieldCell
              labelClassName="text-sm/5"
              unanswered={!answered}
              field={{
                label: "Total approximate miles",
                value:
                  experience.totals.total_approx_miles === null
                    ? null
                    : formatMiles(experience.totals.total_approx_miles),
              }}
            />
            <ApplicationFieldCell
              labelClassName="text-sm/5"
              unanswered={!answered}
              field={{
                label: "Trailer types pulled",
                value: experience.totals.trailer_types.length ? (
                  <span className="inline-flex flex-wrap gap-0.5">
                    {experience.totals.trailer_types.map((type) => (
                      <TrailerChip key={type}>{type}</TrailerChip>
                    ))}
                  </span>
                ) : null,
              }}
            />
            <ApplicationFieldCell
              labelClassName="text-sm/5"
              unanswered={!answered}
              field={{ label: "Years with CDL", value: experience.totals.years_with_cdl }}
            />
            <ApplicationFieldCell
              labelClassName="text-sm/5"
              unanswered={!answered}
              field={{
                label: "Driving jobs in work history",
                value: experience.totals.driving_jobs,
              }}
            />
          </div>
        </div>
      </div>
    </ApplicationCard>
  );
});
