"use client";

import { rehireEligibilityLabel, separationKindLabel } from "@/features/hr-offboarding";
import type { LastSeparationRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

/** Rehire's context: how the last separation in the organization ended. */
export function LastSeparationCard({ separation }: { separation: LastSeparationRead }) {
  const rows: [string, string][] = [
    ["Company", separation.company.name],
    ["Reason", separation.reason ?? "—"],
    ["Kind", separationKindLabel(separation.separation_kind)],
    ["Re-hire", rehireEligibilityLabel(separation.rehire_eligibility)],
    ["Last working day", formatDate(separation.effective_on)],
    ["Last day worked", formatDate(separation.last_day_worked)],
    ...(separation.eligible_after_on
      ? ([["Can be re-hired from", formatDate(separation.eligible_after_on)]] as [string, string][])
      : []),
    ["Completed", formatDate(separation.completed_at)],
  ];

  return (
    <section className="rounded-lg border border-line p-3">
      <h3 className="mb-2 text-sm font-medium text-label">Last separation</h3>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-label-secondary">{label}</dt>
            <dd className="text-sm text-label">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
