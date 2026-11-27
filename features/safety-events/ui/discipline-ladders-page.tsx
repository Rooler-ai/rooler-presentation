"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { useDisciplineLadders } from "../hooks/use-discipline-ladders";
import { DisciplineLadderCard } from "./discipline-ladder-card";

/**
 * Administration › Safety › Warnings and charges (handoff 10 "Warnings, then
 * charges"): one card per behavior ladder, each saving on its own. Route guard:
 * `safety_event:read`; changing a ladder needs `discipline_ladder:manage`.
 */
export function DisciplineLaddersPage() {
  const query = useDisciplineLadders();
  const canEdit = useCan(PERMISSIONS.DISCIPLINE_LADDER_MANAGE);

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-6">
      <SettingsPageHeader
        title="Warnings and charges"
        description={
          canEdit
            ? "Per behavior: the first counted event can send the driver a written warning, later ones a charge or a review. Charges are recorded only; no money moves until pay rules are set."
            : "Per behavior: the first counted event can send the driver a written warning, later ones a charge or a review. Changing this needs the Manage warnings and charges permission."
        }
      />
      {query.isPending ? (
        <div className="flex flex-col gap-3" aria-busy>
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the warnings and charges."
          onRetry={() => void query.refetch()}
        />
      ) : (
        query.data.map((ladder) => (
          <ReportingBoundary
            key={ladder.behavior_key}
            name={`discipline-ladder-${ladder.behavior_key}`}
            variant="compact"
          >
            <DisciplineLadderCard ladder={ladder} canEdit={canEdit} />
          </ReportingBoundary>
        ))
      )}
    </div>
  );
}
