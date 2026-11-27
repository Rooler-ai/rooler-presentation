"use client";

import { useState } from "react";

import { PillTabs } from "@/shared/ui";
import { IconArrowNarrowLeft } from "@/shared/ui/icons";

import { AutoCreateForm } from "./auto-create-form";
import { ManualCreateForm } from "./manual-create-form";

const TAB_ITEMS = [
  { value: "auto" as const, label: "Auto Create" },
  { value: "manual" as const, label: "Manual Create" },
];

export interface CreateLoadPageProps {
  /** Back navigation (header arrow). */
  onBack: () => void;
}

/**
 * Create New Load page (Figma 2144:175073 auto / 2144:175489 manual) — 54px
 * back-arrow bar, centered 848px card with the Auto/Manual pill switcher.
 * Replaces the old create-load sheet/drawer.
 */
export function CreateLoadPage({ onBack }: CreateLoadPageProps) {
  const [tab, setTab] = useState<"auto" | "manual">("auto");

  const switcher = (
    <PillTabs
      items={TAB_ITEMS}
      value={tab}
      onChange={setTab}
      itemClassName="w-[122px]"
      layoutId="create-load-tab-switcher"
    />
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      <header className="flex h-[54px] shrink-0 items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <button type="button" onClick={onBack} aria-label="Back to loads">
          <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
        </button>
        <h1 className="text-xl font-medium leading-8 text-label">Create New Load</h1>
      </header>

      <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 pt-4">
        <div className="flex w-full max-w-[848px] flex-col">
          {tab === "auto" ? (
            <AutoCreateForm switcher={switcher} />
          ) : (
            <ManualCreateForm switcher={switcher} />
          )}
        </div>
      </div>
    </div>
  );
}
