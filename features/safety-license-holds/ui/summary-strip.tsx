"use client";

import { SafetySummaryCard, SafetySummaryCardSkeleton } from "@/entities/safety";

import { useLicenseHoldsOverview } from "../hooks/use-license-holds-overview";
import { useLicenseHoldsUrl } from "../hooks/use-license-holds-url";
import type { AttentionFocus } from "../model/url-state";

/** The frame's row (Figma 6820:88506): four 242px cards from the left; narrower screens wrap them. */
const gridClass = "grid grid-cols-[repeat(auto-fill,minmax(200px,242px))] gap-2";

const CARDS: readonly { key: AttentionFocus; label: string }[] = [
  { key: "holding", label: "Holding dispatch" },
  { key: "proof", label: "Needs proof of reinstatement" },
  { key: "likely", label: "Likely, to review" },
  { key: "unsigned", label: "Unsigned notices" },
];

/**
 * The page's answer at a glance: who is held from dispatch, what waits on
 * proof, what Rooler flagged for review, which notices are unsigned — the
 * frame's plain cards, a label over its figure. Each narrows the list to
 * its rows (`?focus=`); a second click shows them all. Holding dispatch is red
 * while a driver is held. A failed list leaves the strip out — the table under
 * it reports the error.
 */
export function LicenseHoldsSummary() {
  const { counts, ready, isError } = useLicenseHoldsOverview();
  const { focus, setFocus } = useLicenseHoldsUrl();

  if (isError) return null;
  if (!ready) {
    return (
      <div className={gridClass} aria-busy>
        {CARDS.map((card) => (
          <SafetySummaryCardSkeleton key={card.key} size="lg" />
        ))}
      </div>
    );
  }

  return (
    <div className={gridClass}>
      {CARDS.map((card) => {
        const pressed = focus === card.key;
        return (
          <SafetySummaryCard
            key={card.key}
            size="lg"
            label={card.label}
            value={counts[card.key]}
            tone={card.key === "holding" && counts.holding ? "danger" : "neutral"}
            pressed={pressed}
            onClick={() => setFocus(pressed ? null : card.key)}
          />
        );
      })}
    </div>
  );
}
