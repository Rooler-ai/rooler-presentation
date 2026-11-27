"use client";

import { SAFETY_TONE_CLASSES } from "@/entities/safety";
import { cn } from "@/shared/lib/cn";
import { ScopedLink, TruncatedText } from "@/shared/ui";

import type { TicketRow } from "../../lib/citation-detail";

/**
 * A ticket panel's "label: value" list — a 14px label column, the value (a
 * link when the row has one) in the server's tone. Shared by the Main panels
 * and the rail.
 */
export function TicketRows({
  rows,
  labelWidth = "w-[148px]",
}: {
  rows: readonly TicketRow[];
  labelWidth?: string;
}) {
  if (rows.length === 0) {
    return <p className="text-sm/5 font-medium text-label-tertiary">Nothing recorded yet.</p>;
  }
  return (
    <dl className="flex flex-col gap-1.5">
      {rows.map((item) => (
        <div key={item.label} className="flex min-h-5 items-start gap-4 text-sm/5 font-medium">
          <dt className={cn("shrink-0 text-label-secondary", labelWidth)}>{item.label}</dt>
          <dd className="min-w-0 flex-1">
            {item.href ? (
              <ScopedLink
                href={item.href}
                className="w-fit max-w-full truncate text-primary underline [text-underline-position:from-font] hover:text-primary/80"
              >
                {item.value}
              </ScopedLink>
            ) : (
              <TruncatedText
                lines={2}
                className={item.tone ? SAFETY_TONE_CLASSES[item.tone].text : "text-label"}
              >
                {item.value}
              </TruncatedText>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
