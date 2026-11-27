import type { RuleSetPage, RuleSetRead } from "@/shared/api/generated/models";
import { formatDate, toIsoDate } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/components/badge";

import { VERSION_STATE_LABELS, summaryVersionsOf, versionStateOf } from "../lib/rule-set";

/**
 * In-effect / upcoming version summary cards — hidden before the first version
 * exists. A version that starts after today is never shown as in effect (the
 * page's `active` is the latest one when nothing has started yet).
 */
export function VersionSummaryCards({ page }: { page: RuleSetPage }) {
  const today = toIsoDate(new Date());
  const { inEffect, upcoming } = summaryVersionsOf(page, today);
  if (!inEffect && !upcoming) return null;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {inEffect ? <VersionCard title="In effect" read={inEffect} today={today} /> : null}
      {upcoming ? <VersionCard title="Upcoming" read={upcoming} today={today} /> : null}
    </div>
  );
}

function VersionCard({ title, read, today }: { title: string; read: RuleSetRead; today: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border border-line bg-surface-secondary p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-label">
          {title} · Version {read.version}
        </span>
        <Badge variant="outline">{VERSION_STATE_LABELS[versionStateOf(read, today)]}</Badge>
      </div>
      <p className="text-xs text-label-secondary">
        Starts {formatDate(read.effective_from)}
        {read.effective_to ? ` · ends ${formatDate(read.effective_to)}` : ""}
      </p>
      {read.created_by_name ? (
        <p className="text-xs text-label-tertiary">
          Saved by {read.created_by_name} on {formatDate(read.created_at)}
        </p>
      ) : null}
      {read.note ? <p className="text-xs text-label-secondary">{read.note}</p> : null}
    </div>
  );
}

/**
 * Before the first version exists: Rooler's written policy (the `draft`) and
 * what to confirm before saving it (handoff §1 "Nothing is computed until the
 * first version is saved").
 */
export function DraftIntro({ toCheck }: { toCheck: string[] }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-secondary p-3">
      <p className="text-sm font-medium text-label">Nothing is computed yet</p>
      <p className="text-xs text-label-secondary">
        This is Rooler&apos;s written policy, prefilled below. Review it, make any changes, then
        save the first version — inspections before that date never get a pay decision.
      </p>
      {toCheck.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-xs text-label-secondary">
          {toCheck.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
