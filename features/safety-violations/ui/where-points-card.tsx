"use client";

import type { ViolationSummary } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { IconContainer, IconTrailer, IconTruck01, IconUser02 } from "@/shared/ui/icons";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { TruncatedText } from "@/shared/ui/truncated-text";

import { pointSources, type PointSource } from "../lib/violation-board";

const KIND_ICON: Record<PointSource["kind"], typeof IconUser02> = {
  driver: IconUser02,
  truck: IconTruck01,
  trailer: IconTrailer,
  // A unit the server can't tell the kind of (BAC-486): a neutral glyph.
  unit: IconContainer,
};

const KIND_LABEL: Record<PointSource["kind"], string> = {
  driver: "Driver",
  truck: "Truck",
  trailer: "Trailer",
  unit: "Unit",
};

/**
 * "Where the points come from" (Figma 6012:85837): the period's top drivers,
 * trucks and trailers in one bordered list, most points first — a 36px icon
 * tile, the name (a unit charged to us that isn't ours in red) over its
 * violations or dispute note, and the points in a blue pill.
 */
export function WherePointsCard({
  summary,
  isLoading = false,
}: {
  summary: ViolationSummary | undefined;
  /** The summary is on its way: the list's rows as bars. */
  isLoading?: boolean;
}) {
  const rows = summary ? pointSources(summary) : [];
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg/6 font-semibold text-label">Where the points come from</h2>
      {isLoading && !summary ? (
        <ul
          aria-hidden
          className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line"
        >
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="flex items-center gap-2 p-3">
              <Skeleton className="size-9 shrink-0 rounded-full" />
              <span className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-3 w-20" />
              </span>
              <Skeleton className="h-6 w-8 rounded-full" />
            </li>
          ))}
        </ul>
      ) : !summary ? null : rows.length === 0 ? (
        <p className="rounded-2xl border border-line p-3 text-sm/5 font-medium text-label-secondary">
          No violations in this period.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {rows.map((row) => {
            const Icon = KIND_ICON[row.kind];
            return (
              <li key={row.key} className="flex items-center justify-between gap-3 bg-surface p-3">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-label"
                    title={KIND_LABEL[row.kind]}
                  >
                    <Icon className="size-5" aria-hidden />
                    <span className="sr-only">{KIND_LABEL[row.kind]}</span>
                  </span>
                  <span className="flex min-w-0 flex-col font-medium">
                    <TruncatedText
                      className={cn("text-sm/5", row.notOurs ? "text-accent-red" : "text-label")}
                    >
                      {row.name}
                    </TruncatedText>
                    <TruncatedText className="text-xs/4 text-label-tertiary">
                      {row.sub}
                    </TruncatedText>
                  </span>
                </span>
                <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-surface-card px-1 text-xs/4 font-semibold text-primary tabular-nums">
                  {row.points}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
