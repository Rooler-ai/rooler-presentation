"use client";

import type { ReactNode } from "react";

import { useMailSecurityCurrentWeekQuery } from "@/entities/mail-security";
import type { MailSecurityMailSecurityStatsScope } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { ScopedLink } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconArrowNarrowRight } from "@/shared/ui/icons";

import { mailSecuritySettingsHref } from "../../model/tabs";
import { WeekSummary } from "./week-summary";

/**
 * The page's opening — this week so far (`GET /mail-security/stats/current-week`,
 * live): whether anything was flagged, said in one line, over the strip of the
 * week's mail. `scopeSwitch` (Me / Organization) sits in its corner: it is the
 * numbers' own control, here and in the trend under it. When something was
 * flagged, the card leads to the verdict log, where each message can be opened.
 */
export function StatsCurrentWeek({
  scope,
  scopeSwitch,
}: {
  scope: MailSecurityMailSecurityStatsScope;
  scopeSwitch?: ReactNode;
}) {
  const week = useMailSecurityCurrentWeekQuery(scope);
  const flagged = week.data?.counts.flagged ?? 0;

  return (
    <section
      aria-label="This week"
      className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="flex items-center gap-2 text-sm leading-5 text-label-secondary">
          <span className="font-medium text-label">This week</span>
          {week.data ? (
            <>
              <span aria-hidden>·</span>
              since {formatDate(week.data.week_start)}, counted live
            </>
          ) : null}
        </p>
        {scopeSwitch}
      </header>

      {week.isPending ? (
        <Skeleton className="h-[104px] w-full rounded-xl" />
      ) : week.isError || !week.data ? (
        <CompactErrorFallback
          message="Couldn't load this week's numbers."
          onRetry={() => void week.refetch()}
        />
      ) : (
        <>
          <WeekSummary
            counts={week.data.counts}
            released={week.data.released_count}
            reported={week.data.reported_count}
          />
          {flagged > 0 ? (
            <ScopedLink
              href={mailSecuritySettingsHref("verdicts")}
              className="inline-flex w-fit items-center gap-1 text-sm leading-5 font-medium text-link hover:underline [&_svg]:size-4"
            >
              Review the flagged messages
              <IconArrowNarrowRight aria-hidden />
            </ScopedLink>
          ) : null}
        </>
      )}
    </section>
  );
}
