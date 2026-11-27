"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { useInspectionPayRules } from "../hooks/use-inspection-pay-rules";
import { PreviewTool } from "./preview-tool";
import { RuleSetForm } from "./rule-set-form";
import { DraftIntro, VersionSummaryCards } from "./rule-set-overview";
import { VersionHistory } from "./version-history";

/**
 * Administration › Safety › Inspection pay rules (handoff safety 12 §1): the
 * clean bonus, violation charge, late report and team-truck rules, kept as
 * versions. The tab wraps it in `RequireSingleCompany`; the route guard is
 * `pay_decision:read`; saving needs `pay_rule:manage`.
 */
export function InspectionPayRulesPage() {
  const query = useInspectionPayRules();
  const canEdit = useCan(PERMISSIONS.PAY_RULE_MANAGE);

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Inspection pay rules"
        description="The clean bonus, violation charge, late-report charge and team-truck rule, kept as versions. Saving starts a new version; older ones stay as read-only history."
      />
      {query.isPending ? (
        <Skeleton className="h-48 rounded-2xl" aria-busy />
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the inspection pay rules."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          {!query.data.active && !query.data.upcoming ? (
            <DraftIntro toCheck={query.data.to_check ?? []} />
          ) : null}
          <VersionSummaryCards page={query.data} />
          <RuleSetForm
            page={query.data}
            canEdit={canEdit}
            footer={(getUnsavedRules) => (
              <>
                <VersionHistory />
                <PreviewTool getUnsavedRules={getUnsavedRules} />
              </>
            )}
          />
        </>
      )}
    </div>
  );
}
