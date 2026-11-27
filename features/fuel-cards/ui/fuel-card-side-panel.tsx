"use client";

import { type ReactNode } from "react";

import { FuelCardVisual } from "@/entities/fuel";
import type { FuelCardRead } from "@/shared/api/generated/models";
import { isoToMonthYear } from "@/shared/ui/month-year-field";

import { useFuelCardAssignmentsQuery } from "../hooks/use-fuel-card-detail-query";
import { FuelCardHolderTabs } from "./fuel-card-holder-tabs";
import { FuelCardStatusBadge } from "./fuel-card-status-badge";

const currentHolderLabel = (card: FuelCardRead): string | null => {
  if (card.assigned_to === "driver" && card.current_driver) {
    return card.current_driver.full_name ?? "Driver";
  }
  if (card.assigned_to === "truck" && card.current_truck) {
    return `Truck ${card.current_truck.truck_number ?? "—"}`;
  }
  return null;
};

export interface FuelCardSidePanelProps {
  card: FuelCardRead;
  /** `FilesSection` slot — injected from the app layer (FSD: feature→feature ban). */
  filesSlot?: ReactNode;
}

/**
 * Right rail of the card page (Figma 1113:71510): the card itself with its
 * attributes, then holder history / notes / files on a segmented control.
 */
export function FuelCardSidePanel({ card, filesSlot }: FuelCardSidePanelProps) {
  // The card face shows since when the current holder has it, which only the
  // assignment window knows — the same cached query the history tab reads.
  const { rows: assignments } = useFuelCardAssignmentsQuery({ by: "card", uuid: card.uuid });
  const openAssignment = assignments.find((assignment) => !assignment.valid_to);

  return (
    <div className="flex min-h-0 w-full flex-col">
      <section className="flex shrink-0 flex-col gap-3 border-b border-line px-4 pt-3 pb-4">
        <div className="flex items-end justify-between">
          <h2 className="text-lg leading-6 font-semibold text-label">Card info</h2>
          <FuelCardStatusBadge status={card.status} />
        </div>
        <div className="h-px w-full bg-line" />

        <FuelCardVisual
          className="max-w-none"
          network={card.network}
          status={card.status}
          cardNumber={card.card_number}
          nickname={card.nickname}
          holder={currentHolderLabel(card)}
          // Same MM/YY the Add card form types (Figma reads a card, not a log).
          holderSince={isoToMonthYear(openAssignment?.valid_from)}
          copyable
        />

        <dl className="flex flex-col gap-1 rounded-[20px] border border-line px-4 py-3 text-sm leading-5 font-medium">
          <div className="flex items-center gap-4">
            <dt className="w-[110px] shrink-0 text-label-secondary">billable :</dt>
            <dd className="text-label">{card.billable ? "True" : "False"}</dd>
          </div>
          <div className="flex items-center gap-4">
            <dt className="w-[110px] shrink-0 text-label-secondary">auto_calculate :</dt>
            <dd className="text-label">{card.auto_calculate ? "True" : "False"}</dd>
          </div>
        </dl>
      </section>

      <FuelCardHolderTabs
        cardUuid={card.uuid}
        filesSlot={filesSlot}
        className="flex-1 px-4 pt-3 pb-4"
      />
    </div>
  );
}
