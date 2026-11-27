"use client";

import { useState, type ReactNode } from "react";

import type { NoteOwnerType } from "@/shared/lib/notes";
import { NotesPanel } from "@/shared/ui/notes";
import { PillTabs } from "@/shared/ui/pill-tabs";
import { ActivityFeed } from "@/shared/ui/timeline";

export interface NotesActivityTabsProps {
  ownerUuid: string;
  /** Same owner namespace as notes API / timeline (`loads`, `drivers`, …). */
  ownerType: NoteOwnerType;
  /**
   * Optional leading Files tab content, injected from the app layer (FSD:
   * feature→feature ban). Omitted → the switcher is just Activity | Notes.
   */
  filesSlot?: ReactNode;
  className?: string;
}

/**
 * Pill-styled [Files] / Activity / Notes switcher (Figma 219:10404) — the
 * design-refresh notes & activity block of detail pages. Extracted from the
 * load details page; the driver detail sidebar renders it without Files.
 */
export function NotesActivityTabs({
  ownerUuid,
  ownerType,
  filesSlot,
  className,
}: NotesActivityTabsProps) {
  const tabs = filesSlot
    ? (["Files", "Activity", "Notes"] as const)
    : (["Activity", "Notes"] as const);
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]>(
    filesSlot ? "Files" : "Activity",
  );

  return (
    <section className={className}>
      <PillTabs
        items={tabs.map((tab) => ({ value: tab, label: tab }))}
        value={activeTab}
        onChange={setActiveTab}
      />

      <div className="mt-3">
        {activeTab === "Files" ? filesSlot : null}
        {activeTab === "Activity" ? (
          <ActivityFeed ownerUuid={ownerUuid} ownerType={ownerType} />
        ) : null}
        {activeTab === "Notes" ? <NotesPanel ownerUuid={ownerUuid} ownerType={ownerType} /> : null}
      </div>
    </section>
  );
}
