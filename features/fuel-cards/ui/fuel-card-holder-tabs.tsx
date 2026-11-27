"use client";

import { useState, type ReactNode } from "react";

import type { FuelCardAssignmentRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { NotesSection } from "@/shared/ui/notes";
import { SegmentedControl } from "@/shared/ui/segmented-control";

import {
  useFuelCardAssignmentsQuery,
  type FuelCardAssignmentScope,
} from "../hooks/use-fuel-card-detail-query";

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const formatDateTime = (value: string | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date);
};

const holderLabel = (assignment: FuelCardAssignmentRead): string => {
  if (assignment.assigned_to === "driver") return assignment.driver?.full_name ?? "Driver";
  return `Truck ${assignment.truck?.truck_number ?? "—"}`;
};

/**
 * Read from a driver's or truck's end the row names the card, not the holder —
 * the holder is whoever's page this is. Nickname first, as everywhere else a card
 * is named; the last four otherwise, which is how drivers refer to them.
 */
const cardLabel = (assignment: FuelCardAssignmentRead): string => {
  const { nickname, last4, card_number } = assignment.card;
  if (nickname) return nickname;
  return last4 ? `•••• ${last4}` : card_number;
};

/**
 * The assignment timeline (Figma 1083:68510), read from either end.
 *
 * Scoped to a card it is who had it, and when — a fuel purchase attributes to
 * the holder at swipe time, which is exactly this list. Scoped to a driver or
 * a truck it is the cards they have carried: the same rows filtered the other
 * way, so each names the card instead of the holder.
 */
export function FuelCardAssignmentHistory({ scope }: { scope: FuelCardAssignmentScope }) {
  const { rows: assignments, isLoading } = useFuelCardAssignmentsQuery(scope);
  const byCard = scope.by === "card";

  if (isLoading) {
    return <p className="text-sm text-label-tertiary">Loading history…</p>;
  }
  if (!assignments.length) {
    return (
      <p className="text-sm text-label-tertiary">
        {byCard
          ? "This card has never been handed out."
          : scope.by === "driver"
            ? "This driver has never been given a card."
            : "This truck has never carried a card."}
      </p>
    );
  }

  return (
    <ol className="flex flex-col">
      {assignments.map((assignment, index) => {
        const isLast = index === assignments.length - 1;
        return (
          <li key={assignment.uuid} className="flex gap-2">
            <div className="flex w-4 shrink-0 flex-col items-center">
              <span
                aria-hidden
                className="mt-1 size-4 shrink-0 rounded-full border-[3px] border-primary bg-surface"
              />
              {/* The segment fills the rest of the row and overshoots by 12px —
                  the row gap (8px) plus the next ring's offset to its centre —
                  so the rail reads as one line instead of breaking at every
                  ring. */}
              {isLast ? null : <span aria-hidden className="-mb-3 w-0.5 flex-1 bg-primary" />}
            </div>
            <div className={cn("min-w-0 flex-1", !isLast && "pb-2")}>
              <div className="flex flex-col gap-1 rounded-xl border border-line bg-surface-secondary p-2">
                <span className="truncate text-base leading-5 font-medium text-label">
                  {byCard ? holderLabel(assignment) : cardLabel(assignment)}
                </span>
                <span className="text-sm leading-5 text-label-secondary">
                  {formatDateTime(assignment.valid_from)} {"->"}{" "}
                  {assignment.valid_to ? formatDateTime(assignment.valid_to) : "present"}
                </span>
                {assignment.note ? (
                  <span className="text-sm text-label-tertiary">{assignment.note}</span>
                ) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

type HolderTab = "history" | "notes" | "files";

const tabsFor = (byCard: boolean) => [
  { value: "history" as const, label: byCard ? "Holder history" : "Card history" },
  { value: "notes" as const, label: "Notes" },
  { value: "files" as const, label: "Files" },
];

export interface FuelCardHolderTabsProps {
  cardUuid: string;
  /**
   * Read the history from the driver's end instead — every card this driver has
   * held, not every holder of `cardUuid`. Notes and files stay on the card:
   * they belong to the card, not to whoever is holding it.
   */
  driverUuid?: string;
  /** `FilesSection` slot — injected from the app/widget layer (FSD: feature→feature ban). */
  filesSlot?: ReactNode;
  className?: string;
}

/**
 * A card's holder history / notes / files on a segmented control (Figma
 * 1113:71510). Reused by both the card page's `FuelCardSidePanel` and the driver
 * detail page's Fuel-tab rail, each of which frames it differently above.
 */
export function FuelCardHolderTabs({
  cardUuid,
  driverUuid,
  filesSlot,
  className,
}: FuelCardHolderTabsProps) {
  const [tab, setTab] = useState<HolderTab>("history");
  const scope: FuelCardAssignmentScope = driverUuid
    ? { by: "driver", uuid: driverUuid }
    : { by: "card", uuid: cardUuid };

  return (
    <section className={cn("flex min-h-0 flex-col gap-3", className)}>
      <SegmentedControl
        className="w-full [&>button]:flex-1"
        ariaLabel="Card holder details"
        value={tab}
        onValueChange={setTab}
        options={tabsFor(scope.by === "card")}
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "history" ? <FuelCardAssignmentHistory scope={scope} /> : null}
        {tab === "notes" ? <NotesSection ownerUuid={cardUuid} ownerType="fuel_cards" /> : null}
        {tab === "files" ? filesSlot : null}
      </div>
    </section>
  );
}
