"use client";

import { useState } from "react";

import { PillTabs, useScopedRouter } from "@/shared/ui";
import { IconArrowNarrowLeft } from "@/shared/ui/icons";

import { AutoCreateForm } from "./auto-create-form";
import { ManualCreateForm } from "./manual-create-form";

const TAB_ITEMS = [
  { value: "auto" as const, label: "Auto Create" },
  { value: "manual" as const, label: "Manual Create" },
];

/**
 * Add work order page — the Create New Load / Add claim shell: a 54px
 * back-arrow bar over a centred 848px card carrying the Auto/Manual switcher,
 * in place of the old side drawer.
 *
 * Auto uploads the shop invoice and lets the backend extract the work order
 * with its line items; Manual is the full form on one scrolling card. Both land
 * on the created work order's detail page.
 */
export function CreateWorkOrderPage() {
  const router = useScopedRouter();
  const [tab, setTab] = useState<"auto" | "manual">("auto");

  const onCancel = () => router.push("/fleet/work-orders");

  const switcher = (
    <PillTabs
      items={TAB_ITEMS}
      value={tab}
      onChange={setTab}
      itemClassName="w-[122px]"
      layoutId="create-work-order-tab-switcher"
    />
  );

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col bg-surface md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="flex h-[54px] shrink-0 items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <button type="button" onClick={onCancel} aria-label="Back to work orders">
          <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
        </button>
        <h1 className="text-xl leading-8 font-medium text-label">Add work order</h1>
      </header>

      {/* The form is never paged: a card taller than the viewport scrolls
          inside itself, which keeps the footer's Cancel / Create in place. */}
      <div className="flex min-h-0 flex-1 flex-col items-center overflow-hidden px-4 pt-4">
        <div className="flex min-h-0 w-full max-w-[848px] flex-1 flex-col">
          {tab === "auto" ? (
            <AutoCreateForm switcher={switcher} onCancel={onCancel} />
          ) : (
            <ManualCreateForm switcher={switcher} onCancel={onCancel} />
          )}
        </div>
      </div>
    </div>
  );
}
