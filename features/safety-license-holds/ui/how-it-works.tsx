"use client";

import { Button } from "@/shared/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { IconInfoCircle } from "@/shared/ui/icons";

const SECTIONS = [
  {
    title: "CDL disqualifications",
    text: "Rooler counts convictions against the 383.51 tables and opens a likely disqualification: the federal minimum, the state may act on more. Depending on your ticket settings it holds dispatch until someone records the state’s decision, clears it or releases the hold. A confirmed one ends only on proof of reinstatement, never on a date.",
  },
  {
    title: "Notices and license actions",
    text: "The written notices drivers owe the company: a conviction within 30 days (383.31), a license suspension, revocation, cancellation or disqualification by the end of the next business day (383.33). A license action holds dispatch until proof the license is valid again.",
  },
] as const;

/** The rules behind the page, one click away instead of a paragraph over every list. */
export function HowItWorksButton() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-9 gap-1.5 rounded-[10px] border-line font-medium text-label-secondary shadow-none"
        >
          <IconInfoCircle className="size-4" aria-hidden />
          How this works
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="flex w-[420px] max-w-[calc(100vw-2rem)] flex-col gap-3"
      >
        {SECTIONS.map((section) => (
          <section key={section.title} className="flex flex-col gap-1">
            <h3 className="text-sm/5 font-medium text-label">{section.title}</h3>
            <p className="text-sm/5 text-label-secondary">{section.text}</p>
          </section>
        ))}
      </PopoverContent>
    </Popover>
  );
}
