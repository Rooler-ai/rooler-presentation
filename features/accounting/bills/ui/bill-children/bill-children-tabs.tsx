"use client";

import { useId, useState } from "react";
import { motion } from "motion/react";

import { cn } from "@/shared/lib/cn";

import { LineItemsSection } from "./line-items-section";
import { DeductionsSection } from "./deductions-section";
import { StatementLinksSection } from "./statement-links-section";
import { BalanceLinksSection } from "./balance-links-section";

export interface BillChildrenTabsProps {
  billUuid: string;
  batchUuid: string;
  editable: boolean;
  counts: {
    lineItems: number;
    deductions: number;
    statementLinks: number;
    balanceLinks: number;
  };
}

type SectionValue = "line-items" | "deductions" | "statement-links" | "balance-links";

/**
 * Bill children switcher (Figma 918:39613): segmented control with count
 * badges — the active white pill slides between segments with the same motion
 * as the load/driver detail Files / Activity / Notes switcher.
 */
export function BillChildrenTabs({ billUuid, batchUuid, editable, counts }: BillChildrenTabsProps) {
  const [active, setActive] = useState<SectionValue>("line-items");
  // Unique per instance so two mounted switchers never fight over one layoutId.
  const layoutId = useId();

  const tabs: { value: SectionValue; label: string; count: number }[] = [
    { value: "line-items", label: "Line items", count: counts.lineItems },
    { value: "deductions", label: "Deductions", count: counts.deductions },
    { value: "statement-links", label: "Statements", count: counts.statementLinks },
    { value: "balance-links", label: "Balances", count: counts.balanceLinks },
  ];

  const sectionProps = { billUuid, batchUuid, editable };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* The table's bar toolbar below carries its own 12px vertical inset —
          only pad above so the switcher↔toolbar gap stays 12px (Figma 918:39614). */}
      <div className="flex shrink-0 items-center pt-3">
        <div className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-line bg-surface-secondary p-1">
          {tabs.map((tab, index) => {
            const isActive = active === tab.value;
            return (
              <span key={tab.value} className="flex items-center gap-2">
                {index > 0 ? <span className="h-4 w-px shrink-0 bg-line" aria-hidden /> : null}
                <button
                  type="button"
                  onClick={() => setActive(tab.value)}
                  aria-pressed={isActive}
                  className="relative h-7 rounded-lg px-3 text-sm text-label"
                >
                  {isActive ? (
                    <motion.span
                      layoutId={layoutId}
                      layoutDependency={active}
                      transition={{ duration: 0.14, ease: "easeOut" }}
                      className="absolute inset-0 rounded-lg bg-surface shadow-[0px_1px_8px_0px_rgba(137,134,134,0.25)]"
                    />
                  ) : null}
                  <span
                    className={cn(
                      "relative z-10 flex items-center gap-1.5",
                      isActive ? "font-semibold" : "font-medium",
                    )}
                  >
                    <span className="flex flex-col items-center">
                      {tab.label}
                      <span aria-hidden className="invisible h-0 overflow-hidden font-semibold">
                        {tab.label}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "flex size-5 items-center justify-center rounded-full text-xs font-bold",
                        isActive ? "bg-surface-secondary" : "bg-surface",
                      )}
                    >
                      {tab.count}
                    </span>
                  </span>
                </button>
              </span>
            );
          })}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {active === "line-items" ? <LineItemsSection {...sectionProps} /> : null}
        {active === "deductions" ? <DeductionsSection {...sectionProps} /> : null}
        {active === "statement-links" ? <StatementLinksSection {...sectionProps} /> : null}
        {active === "balance-links" ? <BalanceLinksSection {...sectionProps} /> : null}
      </div>
    </div>
  );
}
