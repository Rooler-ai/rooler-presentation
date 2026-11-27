"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { useSafetyEventSettings } from "../hooks/use-safety-events";
import { SafetyEventsSettingsForm } from "./safety-events-settings-form";
import { SafetyGroupsSection } from "./safety-groups-section";

/**
 * Administration › Safety › Safety events & Telegram (handoff 10 "Telegram
 * safety groups"): what goes to the safety groups (one form, Save bar,
 * `safety_event:review` to change, with the coaching defaults: days to coach
 * and the default coach) and the groups themselves (each switch
 * saves at once). Route guard: `safety_event:read`.
 */
export function SafetyEventsSettingsPage() {
  const query = useSafetyEventSettings();
  const canEdit = useCan(PERMISSIONS.SAFETY_EVENT_REVIEW);

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Safety events & Telegram"
        description="Choose which driver safety events are copied into your safety Telegram groups and which groups those are, and who coaches drivers by when."
      />
      {query.isPending ? (
        <div className="flex flex-col gap-3" aria-busy>
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the safety event settings."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <SafetyEventsSettingsForm settings={query.data} canEdit={canEdit}>
          <ReportingBoundary name="safety-events-groups" variant="compact">
            <SafetyGroupsSection settings={query.data} refetchSettings={query.refetch} />
          </ReportingBoundary>
        </SafetyEventsSettingsForm>
      )}
    </div>
  );
}
