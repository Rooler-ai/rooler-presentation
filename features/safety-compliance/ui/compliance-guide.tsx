"use client";

import { SAFETY_TONE_CLASSES, type SafetyTone } from "@/entities/safety";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { IconInfoCircle } from "@/shared/ui/icons";

const LEGEND: ReadonlyArray<{ tone: SafetyTone; term: string; text: string }> = [
  {
    tone: "danger",
    term: "Can’t drive or be dispatched:",
    text: "the rule forbids driving or using the unit. Dispatch blocks it, and it clears only when the record is fixed.",
  },
  {
    tone: "warning",
    term: "Overdue and due soon:",
    text: "a deadline in the rules. Missing it is a violation an auditor finds, but the driver or truck can still run.",
  },
  {
    tone: "attention",
    term: "Needs review:",
    text: "a document came in and a person has to accept it.",
  },
  {
    tone: "success",
    term: "Checked and fine:",
    text: "what Rooler checked, so you can show it to an auditor.",
  },
];

const sectionTitleClass = "text-sm font-semibold text-label";

/**
 * The header's info button: how the board's columns are sorted, what isn't on
 * this page and what the rule chips mean (the former right rail), in a popover.
 */
export function ComplianceGuideButton() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" aria-label="How this page works">
          <IconInfoCircle className="size-4" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="flex max-h-[min(70vh,560px)] w-[min(380px,calc(100vw-2rem))] flex-col gap-4 overflow-y-auto rounded-xl border-line bg-surface text-[13px]/5"
      >
        <section className="flex flex-col gap-2">
          <h2 className={sectionTitleClass}>How items are sorted</h2>
          <ul className="flex flex-col gap-2">
            {LEGEND.map((row) => (
              <li key={row.term} className="flex gap-2">
                <span
                  aria-hidden
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    SAFETY_TONE_CLASSES[row.tone].dot,
                  )}
                />
                <span className="text-label-secondary">
                  <strong className="font-semibold text-label">{row.term}</strong> {row.text}
                </span>
              </li>
            ))}
          </ul>
          <p className="rounded-lg border border-line bg-surface-tertiary px-3 py-2.5 text-label-secondary">
            There’s no “Acknowledge”. Hiding an expired medical card doesn’t make the driver legal.
            Items leave this page when the record behind them is fixed.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className={sectionTitleClass}>Not on this page</h2>
          <p className="text-label-secondary">
            Truck assignments and other dispatch work stay in Dispatch. A driver with no truck isn’t
            a compliance problem.
          </p>
          <p className="text-label-secondary">
            Drivers still in hiring show their blockers on their hiring case. They appear here only
            for the deadlines that run after they start.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className={sectionTitleClass}>Rules cited</h2>
          <p className="text-label-secondary">
            Each chip is the section of 49 CFR the item comes from. Hover for a summary. Rules
            change; Rooler updates them centrally, and your counsel has the final word.
          </p>
        </section>
      </PopoverContent>
    </Popover>
  );
}
