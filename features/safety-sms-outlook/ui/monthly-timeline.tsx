"use client";

import { useState } from "react";
import { BasicDot } from "@/entities/safety";
import type { SmsOutlook } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { IconChevronDown } from "@/shared/ui/icons";
import { eventSentence, type OutlookEventTone } from "../lib/outlook-events";
import { monthSummaries, type MonthSummary } from "../lib/overview-model";

const TONE_CLASSES: Record<OutlookEventTone, string> = {
  body: "text-label",
  success: "text-accent-green",
  muted: "text-label-secondary",
};

const CHIP_CLASSES: Record<OutlookEventTone, string> = {
  body: "bg-surface-tertiary text-label",
  success: "bg-accent-green/10 text-accent-green",
  muted: "bg-surface-tertiary text-label-secondary",
};

/**
 * "What changes each month": one row per snapshot — the date and what the
 * month brings as chips (points posted, records losing weight or leaving,
 * disputes won) — that opens into the server's sentences. The first month
 * starts open; the rest stay a line each, so a year reads in a glance.
 */
export function MonthlyTimeline({ outlook }: { outlook: SmsOutlook }) {
  const months = monthSummaries(outlook.events, outlook.today);
  if (months.length === 0) {
    return (
      <p className="text-[13px]/5 text-label-secondary">
        No change in the next {outlook.months} months.
      </p>
    );
  }
  return (
    <ol className="flex flex-col divide-y divide-line rounded-xl border border-line">
      {months.map((month, index) => (
        <MonthRow
          key={month.snapshotDate}
          month={month}
          today={outlook.today}
          defaultOpen={index === 0}
        />
      ))}
    </ol>
  );
}

function MonthRow({
  month,
  today,
  defaultOpen,
}: {
  month: MonthSummary;
  today: string;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <li>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 text-left outline-none hover:bg-surface-secondary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
          <span className="w-[96px] shrink-0 text-sm/5 font-semibold text-label">
            {month.label}
          </span>
          <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">
            {month.chips.map((chip) => (
              <span
                key={chip.text}
                className={cn(
                  "inline-flex h-[22px] items-center rounded-full px-2.5 text-xs/4 font-medium whitespace-nowrap",
                  CHIP_CLASSES[chip.tone],
                )}
              >
                {chip.text}
              </span>
            ))}
          </span>
          <span className="ml-auto flex items-center gap-2 text-xs/4 text-label-tertiary">
            {month.events.length} {month.events.length === 1 ? "change" : "changes"}
            <IconChevronDown
              aria-hidden
              className={cn("size-4 transition-transform", open && "rotate-180")}
            />
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="flex flex-col gap-1 border-t border-line bg-surface-secondary/40 px-4 py-3 pl-[124px] text-[13px]/5">
            {month.events.map((event, i) => {
              const sentence = eventSentence(event, today);
              if (!sentence) return null;
              return (
                <li key={i} className="flex items-start gap-2">
                  {event.basic ? (
                    <BasicDot basic={event.basic} className="mt-1.5" />
                  ) : (
                    <span
                      aria-hidden
                      className="mt-1.5 size-2 shrink-0 rounded-[2px] bg-label-quaternary"
                    />
                  )}
                  <span className={TONE_CLASSES[sentence.tone]}>{sentence.text}</span>
                </li>
              );
            })}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}
