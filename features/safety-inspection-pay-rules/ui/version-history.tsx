"use client";

import { formatDate, toIsoDate } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/components/badge";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsSection } from "@/shared/ui/settings-page";

import { useInspectionPayRuleVersions } from "../hooks/use-inspection-pay-rules";
import { VERSION_STATE_LABELS, versionStateOf } from "../lib/rule-set";

/** `GET …/inspection-pay-rules/versions` — every saved version, newest first. */
export function VersionHistory() {
  const query = useInspectionPayRuleVersions();

  if (query.isPending) return <Skeleton className="h-24 rounded-2xl" aria-busy />;
  if (query.isError) {
    return (
      <CompactErrorFallback
        message="Couldn't load the version history."
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (query.data.length === 0) return null;
  const today = toIsoDate(new Date());

  return (
    <SettingsSection id="inspection-pay-rules-history" title="Version history">
      <ul className="flex flex-col divide-y divide-line">
        {query.data.map((read) => (
          <li
            key={read.uuid}
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
          >
            <div className="flex flex-col gap-0.5">
              <span className="text-sm text-label">
                Version {read.version} · starts {formatDate(read.effective_from)}
                {read.effective_to ? ` · ends ${formatDate(read.effective_to)}` : ""}
              </span>
              {read.created_by_name ? (
                <span className="text-xs text-label-tertiary">
                  Saved by {read.created_by_name} on {formatDate(read.created_at)}
                  {read.note ? ` · ${read.note}` : ""}
                </span>
              ) : null}
            </div>
            <Badge variant="outline">{VERSION_STATE_LABELS[versionStateOf(read, today)]}</Badge>
          </li>
        ))}
      </ul>
    </SettingsSection>
  );
}
