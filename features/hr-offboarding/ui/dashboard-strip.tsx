"use client";

import { AlarmClock, CheckCircle2, ListChecks, Users } from "lucide-react";

import { Spinner } from "@/shared/ui/components/spinner";

import { useOffboardingDashboardQuery } from "../hooks/use-offboarding-dashboard-query";

/** Top-of-page counters: active exits, completed, overdue tasks, total. */
export function OffboardingDashboardStrip() {
  const { data, isLoading } = useOffboardingDashboardQuery();

  if (isLoading && !data) {
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
        <Spinner className="size-3.5" aria-hidden />
        Loading summary…
      </div>
    );
  }

  const active = data?.active ?? 0;
  const completed = data?.completed ?? 0;
  const overdue = data?.overdue_tasks ?? 0;
  const total = Object.values(data?.status_counts ?? {}).reduce((sum, n) => sum + n, 0);

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Stat
        icon={<ListChecks className="h-4 w-4 text-muted-foreground" />}
        label="Total processes"
        value={total}
      />
      <Stat
        icon={<Users className="h-4 w-4 text-blue-600" />}
        label="Active exits"
        value={active}
        accent="text-blue-700 dark:text-blue-300"
      />
      <Stat
        icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
        label="Completed"
        value={completed}
        accent="text-emerald-700 dark:text-emerald-300"
      />
      <Stat
        icon={<AlarmClock className="h-4 w-4 text-amber-600" />}
        label="Overdue tasks"
        value={overdue}
        accent={overdue > 0 ? "text-amber-700 dark:text-amber-300" : undefined}
      />
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  accent?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted">{icon}</span>
      <div className="flex flex-col">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span
          className={
            accent
              ? `text-sm font-semibold tabular-nums ${accent}`
              : "text-sm font-semibold tabular-nums"
          }
        >
          {value}
        </span>
      </div>
    </div>
  );
}
