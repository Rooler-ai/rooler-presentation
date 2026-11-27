"use client";

import type { ReactNode } from "react";

import type { ClaimsSummaryRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";

const crashSentence = (summary: ClaimsSummaryRead | undefined): string => {
  if (!summary || summary.open === 0) return "Claims from one crash share a crash file.";
  const { open, open_from_crashes: fromCrashes } = summary;
  return `${fromCrashes} of the ${open} open ${open === 1 ? "claim" : "claims"} ${
    fromCrashes === 1 ? "comes" : "come"
  } from crashes; claims from one crash share a crash file.`;
};

/** One explainer block of the rail: a white panel, an 18px title over 14px copy. */
function RailSection({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-2 bg-surface px-4 pt-3 pb-4 text-sm/5 text-label-secondary",
        className,
      )}
    >
      <h2 className="text-lg/6 font-semibold text-label">{title}</h2>
      {children}
    </section>
  );
}

/**
 * The board's right rail (Figma Claims 5820:100119, design §3): three white
 * panels 4px apart in a full-height 412px column — the cargo claim clock, how
 * claims relate to crashes, and what "Claimed against you" counts. The crash card's counts
 * come from the summary; the mockup's per-crash grouping has no backend field
 * (G9), so that clause is left out.
 */
export function ClaimsBoardRail({ summary }: { summary: ClaimsSummaryRead | undefined }) {
  return (
    <aside className="flex w-full shrink-0 flex-col gap-1 xl:min-h-0 xl:w-[412px] xl:overflow-y-auto">
      <RailSection title="The cargo claim clock">
        <ul className="flex list-disc flex-col gap-2 pl-[18px]">
          <li>The shipper has 9 months after delivery to file in writing.</li>
          <li>
            Acknowledge a written claim within 30 days, unless you’ve already paid or declined it
            (49 CFR 370.5).
          </li>
          <li>
            Pay, decline or make a firm offer in writing within 120 days. If you can’t, write to the
            claimant then and every 60 days after with the status and why (49 CFR 370.9).
          </li>
          <li>
            After a written decline, the claimant has at least 2 years to sue (49 U.S.C. 14706).
          </li>
        </ul>
        <p className="text-label-tertiary">
          Rooler puts these dates on each cargo claim and reminds the owner before each one.
        </p>
      </RailSection>

      <RailSection title="Claims and crashes">
        <p>
          A crash is a safety record: it goes in the accident register when it meets the DOT
          definition. A claim tracks money. {crashSentence(summary)} Cargo claims that don’t come
          from a crash never show on FMCSA’s crash list.
        </p>
      </RailSection>

      {/* The last panel runs to the bottom of the page, as in the design. */}
      <RailSection title="What “Claimed against you” counts" className="flex-1">
        <p>
          The amounts claimants have put in writing on open claims, before any deductible or insurer
          payment. Insurer reserves aren’t included, and a claim with no amount yet shows “Not
          stated”, not zero.
        </p>
      </RailSection>
    </aside>
  );
}
