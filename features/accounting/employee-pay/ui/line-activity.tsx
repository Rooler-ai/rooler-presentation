"use client";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { formatDateTime, titleCase } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";

import {
  useEmployeePayActivityQuery,
  type EmployeePayLineRef,
} from "../hooks/use-employee-pay-query";
import { describeActivityChanges } from "../lib/activity";

/**
 * Everything done to one month of one person's pay, newest first: saves (with
 * the fields changed), advances and charges added or removed, mark paid and
 * unmark — each with who did it and when. The sentence is the backend's own.
 */
export function LineActivity({ lineRef }: { lineRef: EmployeePayLineRef }) {
  const { data, isLoading, isError, error, refetch } = useEmployeePayActivityQuery(lineRef);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="flex flex-col items-start gap-2 py-4">
        <p className="text-sm text-label-secondary">
          {getApiErrorMessage(error, "Failed to load the activity")}
        </p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  const entries = data ?? [];
  if (entries.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-label-tertiary">
        Nobody has changed this month yet. Saves, advances, charges and payments will be listed
        here.
      </p>
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
      {entries.map((entry) => (
        <li key={entry.uuid} className="flex flex-col gap-0.5 px-3 py-2.5">
          <span className="text-sm text-label">{entry.description || titleCase(entry.action)}</span>
          {describeActivityChanges(entry.changes).map((change) => (
            <span key={change} className="text-sm text-label-secondary tabular-nums">
              {change}
            </span>
          ))}
          <span className="text-xs text-label-tertiary">
            {entry.by?.full_name ? `${entry.by.full_name} · ` : ""}
            {formatDateTime(entry.at)}
          </span>
        </li>
      ))}
    </ul>
  );
}
