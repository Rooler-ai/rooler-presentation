import { SafetyMainPanel, SafetyPanelEmpty } from "@/entities/safety";
import type { AppSafetyIncidentFilesSchemasIncidentFilesCheckRead as FileCheckRead } from "@/shared/api/generated/models";

import { ToneDot } from "./parts";

/**
 * "What Rooler checked" — a panel of the file's Main tab, beside the fault
 * decision: rule results from the file's records, in the backend's order.
 */
export function ChecksCard({ checks, grow }: { checks: FileCheckRead[]; grow?: boolean }) {
  return (
    <SafetyMainPanel name="incident-file-checks" title="What Rooler checked" grow={grow}>
      <div className="flex flex-col gap-2.5 text-[13px]/5">
        <p className="text-label-secondary">
          Rules run on the records in this file, every night and on every change.
        </p>
        {checks.length === 0 ? (
          <SafetyPanelEmpty>Nothing to check yet.</SafetyPanelEmpty>
        ) : (
          <ul className="flex flex-col gap-2">
            {checks.map((check) => (
              <li key={`${check.key}-${check.text}`} className="flex gap-2.5">
                <ToneDot tone={check.level === "ok" ? "success" : "warning"} className="mt-1.5" />
                <span className="text-label">
                  {check.text}
                  {check.level === "suggest" ? (
                    <span className="text-label-secondary"> (suggestion)</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SafetyMainPanel>
  );
}
