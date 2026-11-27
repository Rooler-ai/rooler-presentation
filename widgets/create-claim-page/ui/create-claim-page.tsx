"use client";

import { useState } from "react";

import { useSearchParams } from "next/navigation";

import { OPEN_CLAIM_CRASH_PARAM } from "@/features/safety-crashes";
import { PillTabs, useScopedRouter } from "@/shared/ui";
import { IconArrowNarrowLeft } from "@/shared/ui/icons";

import { OPEN_CLAIM_INCIDENT_FILE_PARAM } from "../model/claim-create-forms";

import { AutoCreateForm } from "./auto-create-form";
import { CrashLinkLine } from "./crash-link-line";
import { ManualCreateForm } from "./manual-create-form";

const TAB_ITEMS = [
  { value: "auto" as const, label: "Auto Create" },
  { value: "manual" as const, label: "Manual Create" },
];

/**
 * Add claim page (Figma 2602:49518 auto / 2602:50291 manual) — the Create New
 * Load shell: a 54px back-arrow bar over a centred 848px card carrying the
 * Auto/Manual switcher.
 *
 * Auto uploads the document and lets the backend extract the claim; Manual is
 * the full form on one scrolling card. Both land on the created claim's detail
 * page, where the fields neither path sets are finished off.
 *
 * Opened from a crash ("Open a claim", `?crash={uuid}`), both paths send
 * `crash_uuid` and the page says which crash the claim links to. Opened from
 * an incident file (`?incident_file={uuid}`), Manual Create's File field
 * starts on it.
 */
export function CreateClaimPage() {
  const router = useScopedRouter();
  const searchParams = useSearchParams();
  const crashUuid = searchParams.get(OPEN_CLAIM_CRASH_PARAM) || null;
  const incidentFileUuid = searchParams.get(OPEN_CLAIM_INCIDENT_FILE_PARAM) || null;
  const [tab, setTab] = useState<"auto" | "manual">("auto");

  const onCancel = () => router.push("/safety/claims");

  const switcher = (
    <>
      <PillTabs
        items={TAB_ITEMS}
        value={tab}
        onChange={setTab}
        itemClassName="w-[122px]"
        layoutId="create-claim-tab-switcher"
      />
      {crashUuid ? <CrashLinkLine crashUuid={crashUuid} /> : null}
    </>
  );

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col bg-surface md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="flex h-[54px] shrink-0 items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <button type="button" onClick={onCancel} aria-label="Back to claims">
          <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
        </button>
        <h1 className="text-xl leading-8 font-medium text-label">Add claim</h1>
      </header>

      {/* The form is never paged: a card taller than the viewport scrolls
          inside itself, which is what keeps the footer's Cancel / Create in
          place instead of trailing off the bottom of a long form. */}
      <div className="flex min-h-0 flex-1 flex-col items-center overflow-hidden px-4 pt-4">
        <div className="flex min-h-0 w-full max-w-[848px] flex-1 flex-col">
          {tab === "auto" ? (
            <AutoCreateForm switcher={switcher} onCancel={onCancel} crashUuid={crashUuid} />
          ) : (
            <ManualCreateForm
              switcher={switcher}
              onCancel={onCancel}
              crashUuid={crashUuid}
              incidentFileUuid={incidentFileUuid}
            />
          )}
        </div>
      </div>
    </div>
  );
}
