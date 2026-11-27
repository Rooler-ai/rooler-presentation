"use client";

import { useRecordTab } from "@/shared/hooks";
import { PillTabs, ReportingBoundary } from "@/shared/ui";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { useTrainingSettingsAccess } from "../hooks/use-training-access";
import { LessonsSection } from "./lessons-section";
import { RulesEditor } from "./rules-editor";

const TABS = ["lessons", "rules"] as const;
type Tab = (typeof TABS)[number];

const TAB_ITEMS = [
  { value: "lessons", label: "Lessons" },
  { value: "rules", label: "Rules" },
] as const;

/**
 * Administration › Safety › Training (safety handoff 15 "Settings"): the
 * company's lesson catalog and the rules that assign lessons. One company at a
 * time (the route sits behind `RequireSingleCompany`). Reading needs
 * `training:manage` or `safety_event:read`; every change needs
 * `training:manage` (read-only otherwise).
 */
export function TrainingSettingsPage() {
  const { activeTab, goToTab } = useRecordTab<Tab>(TABS, "lessons");
  const { canManage } = useTrainingSettingsAccess();

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Training"
        description={
          canManage
            ? "The lessons drivers take, and the rules that assign them after a violation, an accident, a warning, a coached event or a new hire."
            : "The lessons drivers take, and the rules that assign them. Changing this needs the Manage training permission."
        }
      />
      <PillTabs
        items={TAB_ITEMS}
        value={activeTab}
        onChange={goToTab}
        ariaLabel="Training settings"
        className="self-start"
      />
      {activeTab === "lessons" ? (
        <ReportingBoundary name="training-lessons" variant="compact">
          <LessonsSection canManage={canManage} />
        </ReportingBoundary>
      ) : (
        <ReportingBoundary name="training-rules" variant="compact">
          <RulesEditor canManage={canManage} />
        </ReportingBoundary>
      )}
    </div>
  );
}
