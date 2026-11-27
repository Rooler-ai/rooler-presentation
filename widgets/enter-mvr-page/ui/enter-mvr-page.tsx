"use client";

import { useState } from "react";

import type { MvrSaved } from "@/features/safety-mvr-entry";
import { PillTabs, useScopedRouter } from "@/shared/ui";
import { SectionPage } from "@/shared/ui/section-page";
import { IconArrowNarrowLeft } from "@/shared/ui/icons";

import { AutoEntryForm } from "./auto-entry-form";
import { ManualEntryForm } from "./manual-entry-form";
import { MvrSavedCard } from "./mvr-saved-card";

const TAB_ITEMS = [
  { value: "auto" as const, label: "Auto" },
  { value: "manual" as const, label: "Manual" },
];

/**
 * Enter MVR page — the New ticket shell: a 54px back-arrow bar over a centred
 * 848px card with the Auto / Manual switcher, in place of the Enter MVR
 * modal. Auto reads the MVR and opens the form filled for review; Manual is
 * the full form. After the save the card shows what Rooler did with each
 * conviction; Done returns to the tickets.
 */
export function EnterMvrPage() {
  const router = useScopedRouter();
  const [tab, setTab] = useState<"auto" | "manual">("auto");
  const [saved, setSaved] = useState<MvrSaved | null>(null);
  const toTickets = () => router.push("/safety/tickets");

  const switcher = (
    <PillTabs
      items={TAB_ITEMS}
      value={tab}
      onChange={setTab}
      itemClassName="w-[122px]"
      layoutId="enter-mvr-tab-switcher"
    />
  );

  return (
    // Edge to edge, as the Tickets list it comes from: the shell's padding is cancelled.
    <SectionPage className="bg-surface">
      <header className="flex h-[54px] shrink-0 items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <button type="button" onClick={toTickets} aria-label="Back to tickets">
          <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
        </button>
        <h1 className="text-xl leading-8 font-medium text-label">
          {saved ? "MVR saved" : "Enter convictions from an MVR"}
        </h1>
      </header>

      <div className="flex min-h-0 flex-1 flex-col items-center overflow-hidden px-4 pt-4">
        <div className="flex min-h-0 w-full max-w-[848px] flex-1 flex-col">
          {saved ? (
            <MvrSavedCard saved={saved} onDone={toTickets} />
          ) : tab === "auto" ? (
            <AutoEntryForm switcher={switcher} onCancel={toTickets} onSaved={setSaved} />
          ) : (
            <ManualEntryForm switcher={switcher} onCancel={toTickets} onSaved={setSaved} />
          )}
        </div>
      </div>
    </SectionPage>
  );
}
