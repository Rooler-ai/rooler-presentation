"use client";

import { Fragment, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";

import type { ApplicationEditSection } from "../../../../lib/application-edit";
import { ApplicationEditButton } from "./application-edit-button";

export interface ApplicationCardProps {
  title: string;
  /** Accessible name of the edit pencil and its dialog's title — "Edit address". */
  editLabel: string;
  /** The application section the pencil edits (`PATCH …/application`). */
  editSection: ApplicationEditSection;
  /** The candidate's hiring case — without it the pencil is left out. */
  caseUuid?: string;
  className?: string;
  children: ReactNode;
}

/**
 * One card of the Application tab (Figma 5469:90993 and its siblings): a
 * 16px-radius frame on the card surface whose strip holds the title and the
 * edit pencil, with the card's body below. The pencil opens the section's
 * staff edit once the driver has signed (`ApplicationEditButton`).
 */
export const ApplicationCard = ({
  title,
  editLabel,
  editSection,
  caseUuid,
  className,
  children,
}: ApplicationCardProps) => (
  <section className={cn("bg-surface p-3", className)}>
    <div className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface-card">
      <div className="flex items-center justify-between gap-3 px-4 py-2">
        <h2 className="truncate text-lg/6 font-semibold text-label">{title}</h2>
        <ApplicationEditButton caseUuid={caseUuid} section={editSection} label={editLabel} />
      </div>
      {children}
    </div>
  </section>
);

/** The card's loading stand-in: the strip's title and a body-sized block. */
export const ApplicationCardSkeleton = ({ title, rows = 2 }: { title: string; rows?: number }) => (
  <section className="bg-surface p-3">
    <div className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface-card">
      <div className="flex items-center px-4 py-2">
        <h2 className="text-lg/6 font-semibold text-label">{title}</h2>
      </div>
      <Skeleton className="rounded-2xl" style={{ height: 32 + rows * 44 }} />
    </div>
  </section>
);

export interface ApplicationField {
  label: string;
  /** `null` / empty reads "Missing" in orange, as the frames show an absent answer. */
  value: ReactNode;
}

/**
 * A field's value, or the design's orange "Missing" when there is none — the
 * one value the frame still sets in semibold 14/18 (Figma 5469:91171).
 * `unanswered`: there is no application to have answered it (13k), so the
 * empty value is the plain "--" instead.
 */
export const ApplicationFieldValue = ({
  value,
  unanswered = false,
}: {
  value: ReactNode;
  unanswered?: boolean;
}) =>
  value === null || value === undefined || value === "" ? (
    unanswered ? (
      <>--</>
    ) : (
      <span className="font-semibold leading-4.5 text-accent-orange">Missing</span>
    )
  ) : (
    <>{value}</>
  );

/**
 * The card's body as columns of label → value rows (Figma 5469:90999): a
 * white 16px-radius box, the columns parted by hairlines, a hairline under
 * every row except a full column's last — a shorter column keeps its trailing
 * rule so the lines meet across the card. One column below `md`.
 */
export const ApplicationFieldColumns = ({
  columns,
  unanswered = false,
}: {
  columns: ApplicationField[][];
  /** No application on file — an empty value reads "--", not "Missing". */
  unanswered?: boolean;
}) => {
  const maxRows = Math.max(...columns.map((column) => column.length));

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 md:flex-row md:items-start">
      {columns.map((column, columnIndex) => (
        <Fragment key={columnIndex}>
          {columnIndex > 0 ? (
            <div className="h-px w-full bg-line md:h-auto md:w-px md:self-stretch" aria-hidden />
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            {column.map((field, rowIndex) => (
              <Fragment key={field.label}>
                {/* A label wraps when the column is narrow (1280px with the
                    sidebar); the value keeps its line. */}
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 font-medium leading-5 break-words text-label-secondary">
                    {field.label}
                  </span>
                  <span className="shrink-0 text-right font-medium leading-5 text-label">
                    <ApplicationFieldValue value={field.value} unanswered={unanswered} />
                  </span>
                </div>
                {rowIndex < column.length - 1 || column.length < maxRows ? (
                  <div className="border-t border-line" aria-hidden />
                ) : null}
              </Fragment>
            ))}
          </div>
        </Fragment>
      ))}
    </div>
  );
};

/**
 * A label-over-value cell of an entry's field grid (Figma 5469:91296): the
 * label 12/18, the value 14/20, both medium. The driving-experience summary
 * keeps a 14/20 label (`labelClassName="text-sm/5"`, Figma 5469:91647).
 */
export const ApplicationFieldCell = ({
  field,
  labelClassName,
  unanswered = false,
}: {
  field: ApplicationField;
  labelClassName?: string;
  /** No application on file — an empty value reads "--", not "Missing". */
  unanswered?: boolean;
}) => (
  <div className="flex min-w-0 flex-col gap-0.5 px-3 py-2">
    <span className={cn("text-xs/4.5 font-medium text-label-secondary", labelClassName)}>
      {field.label}
    </span>
    {/* Free text (a reason for leaving, an explanation) wraps rather than clips. */}
    <span className="text-sm/5 font-medium break-words text-label">
      <ApplicationFieldValue value={field.value} unanswered={unanswered} />
    </span>
  </div>
);

/**
 * One entry of a history card (Figma 5469:91288 / 5469:91521): a white
 * 16px-radius box — a header row over rows of field cells parted by
 * hairlines. Three cells a row from `md`, stacked below. Entries stack with
 * no gap, as the frames draw them.
 */
export const ApplicationEntryBox = ({
  header,
  headerClassName,
  rows,
}: {
  header: ReactNode;
  /** The header row's own layout — `items-center` for a one-line header, `items-start` for two. */
  headerClassName?: string;
  rows: ReactNode[][];
}) => (
  <div className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
    <div
      className={cn("flex justify-between gap-3 border-b border-line px-3 py-2", headerClassName)}
    >
      {header}
    </div>
    <div className="divide-y divide-line">
      {rows.map((cells, rowIndex) => (
        <div
          key={rowIndex}
          className={cn(
            "grid divide-y divide-line md:divide-x md:divide-y-0",
            // A lone cell (a gap's explanation) spans the entry, as the frame draws it.
            cells.length > 1 && "md:grid-cols-3",
          )}
        >
          {cells}
        </div>
      ))}
    </div>
  </div>
);

/** A card body with no entries: the server's one-line summary in a white box. */
export const ApplicationEmptyLine = ({ children }: { children: ReactNode }) => (
  <div className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm/5 font-medium text-label-secondary">
    {children}
  </div>
);

/**
 * A line above the cards about what they show — the application isn't signed
 * yet, a newer draft is open, a warning on the answers. Same strip as a card
 * (not drawn in the frame; kept quiet on purpose). `warning` lines are orange.
 */
export const ApplicationNotice = ({
  title,
  lines = [],
  tone = "info",
}: {
  title: string;
  lines?: string[];
  tone?: "info" | "warning";
}) => (
  <section className="bg-surface p-3">
    <div className="flex flex-col gap-0.5 rounded-2xl border border-line bg-surface-card px-4 py-3 text-sm/5">
      <p className={cn("font-semibold", tone === "warning" ? "text-accent-orange" : "text-label")}>
        {title}
      </p>
      {lines.map((line) => (
        <p key={line} className="font-medium text-label-secondary">
          {line}
        </p>
      ))}
    </div>
  </section>
);
