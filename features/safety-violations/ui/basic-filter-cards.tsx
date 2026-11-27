"use client";

import type { ViolationSummary } from "@/shared/api/generated/models";
import { SAFETY_BASIC_META, SafetySummaryCard } from "@/entities/safety";

import { basicCards } from "../lib/violation-board";
import type { ViolationBasicFilter } from "../model/types";

/**
 * The BASIC cards (points per BASIC + "Not scored by SMS") in one row (Figma
 * 6012:85372) — the Safety boards' shared summary card at its large size, as a
 * toggle that filters the table; pressing the selected card clears it.
 */
export function BasicFilterCards({
  summary,
  withHazmat,
  selected,
  onSelect,
}: {
  summary: ViolationSummary;
  withHazmat: boolean;
  selected: ViolationBasicFilter | null;
  onSelect: (basic: ViolationBasicFilter | null) => void;
}) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2">
      {basicCards(summary, withHazmat).map((card) => {
        const pressed = selected === card.basic;
        return (
          <SafetySummaryCard
            key={card.basic}
            size="lg"
            label={basicFilterName(card.basic)}
            value={
              <span className={card.empty ? "text-label-tertiary" : undefined}>{card.value}</span>
            }
            sub={card.sub}
            pressed={pressed}
            onClick={() => onSelect(pressed ? null : card.basic)}
          />
        );
      })}
    </div>
  );
}

/** The BASIC name the filter chip and cards show. */
export const basicFilterName = (basic: ViolationBasicFilter): string =>
  basic === "none" ? SAFETY_BASIC_META.none.name : SAFETY_BASIC_META[basic].shortName;
