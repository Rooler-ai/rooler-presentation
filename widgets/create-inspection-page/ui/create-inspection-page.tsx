"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

import { PillTabs, useScopedRouter } from "@/shared/ui";
import { IconArrowNarrowLeft } from "@/shared/ui/icons";

import { readInspectionPrefill } from "../model/prefill";
import { AutoCreateForm } from "./auto-create-form";
import { ManualCreateForm } from "./manual-create-form";

const TAB_ITEMS = [
  { value: "auto" as const, label: "Auto Create" },
  { value: "manual" as const, label: "Manual Create" },
];

/**
 * Add inspection page — the Add claim / Add work order shell: a 54px back-arrow
 * bar over a centred 848px card carrying the Auto/Manual switcher, in place of
 * the old three-step modal (which stays, for editing an existing inspection).
 *
 * Auto uploads the DOT report and lets the backend extract the inspection with
 * its violation grid; Manual is the full form on one scrolling card. A host can
 * link here with its own unit pinned (`?truck=…&lock=truck_uuid`), which is how
 * a vehicle's Inspections tab opens it. Both tabs land on the created record.
 */
export function CreateInspectionPage() {
  const router = useScopedRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<"auto" | "manual">("auto");

  const { values, lockedFields } = useMemo(
    () => readInspectionPrefill(searchParams),
    [searchParams],
  );

  const onCancel = () => router.push("/safety/inspection");

  const switcher = (
    <PillTabs
      items={TAB_ITEMS}
      value={tab}
      onChange={setTab}
      itemClassName="w-[122px]"
      layoutId="create-inspection-tab-switcher"
    />
  );

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col bg-surface md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="flex h-[54px] shrink-0 items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <button type="button" onClick={onCancel} aria-label="Back to inspections">
          <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
        </button>
        <h1 className="text-xl leading-8 font-medium text-label">Add inspection</h1>
      </header>

      {/* The form is never paged: a card taller than the viewport scrolls
          inside itself, which keeps the footer's Cancel / Create in place. */}
      <div className="flex min-h-0 flex-1 flex-col items-center overflow-hidden px-4 pt-4">
        <div className="flex min-h-0 w-full max-w-[848px] flex-1 flex-col">
          {tab === "auto" ? (
            <AutoCreateForm
              switcher={switcher}
              onCancel={onCancel}
              prefill={values}
              lockedFields={lockedFields}
            />
          ) : (
            <ManualCreateForm
              switcher={switcher}
              onCancel={onCancel}
              prefill={values}
              lockedFields={lockedFields}
            />
          )}
        </div>
      </div>
    </div>
  );
}
