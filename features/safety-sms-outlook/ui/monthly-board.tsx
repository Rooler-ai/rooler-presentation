"use client";

import { useMe } from "@/entities/user";
import { SafetyRailCard } from "@/entities/safety";
import type { SmsOutlook } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { ReportingBoundary, ScopedLink } from "@/shared/ui";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { useSingleCompanyId } from "@/shared/tenancy";
import { useSmsOutlookContext } from "../hooks/sms-outlook-context";
import { monthYearLabel } from "../lib/outlook-dates";
import { MonthlyTimeline } from "./monthly-timeline";
import { ScenarioBar } from "./scenario-bar";
import { MonthlySkeleton } from "./view-skeletons";
import { SnapshotsTable } from "./snapshots-table";

const panel = "shrink-0 bg-surface p-3";

/**
 * Safety › SMS outlook › Month by month: the same outlook as the overview
 * (the same scenario, editable here too), spread out — every BASIC's measure at each
 * of the next 12 snapshots, then what each month brings, beside how the
 * measures work. The frontend computes no number.
 */
export function MonthlyBoard({ overviewHref }: { overviewHref: string }) {
  const outlook = useSmsOutlookContext();
  const singleCompanyId = useSingleCompanyId();
  const { companies } = useMe();
  const company = companies.find((c) => c.uuid === singleCompanyId) ?? null;
  const { data, query } = outlook;

  if (!data && query.isPending) return <MonthlySkeleton />;
  if (!data) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
        <div className={panel}>
          <CompactErrorFallback
            message="Couldn't load the SMS outlook."
            onRetry={() => void query.refetch()}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      aria-busy={outlook.isUpdating}
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1 transition-opacity",
        outlook.isUpdating && "opacity-70",
      )}
    >
      <div className={cn(panel, "flex flex-wrap items-center justify-between gap-x-6 gap-y-2")}>
        <p className="text-[13px]/5 text-label-secondary">
          Rooler estimate using FMCSA’s method (version {data.methodology_version},{" "}
          {monthYearLabel(data.methodology_date)}). The scenario is shared with the overview.
        </p>
        <ScenarioBar
          outlook={data}
          clean={outlook.clean}
          powerUnits={outlook.powerUnits}
          assumeWon={outlook.assumeWon}
          canReadDisputes={outlook.canReadDisputes}
          onCleanChange={outlook.setClean}
          onPowerUnitsChange={outlook.setPowerUnits}
          onToggleDispute={outlook.toggleDispute}
          onReset={outlook.reset}
        />
      </div>
      <div className={panel}>
        <ReportingBoundary name="safety-sms-outlook-snapshots" variant="compact">
          <SnapshotsTable outlook={data} />
        </ReportingBoundary>
      </div>
      <div className={cn(panel, "flex flex-1 flex-col gap-4 xl:flex-row xl:items-start")}>
        <section
          aria-labelledby="sms-monthly-changes"
          className="flex min-w-0 flex-1 flex-col gap-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 id="sms-monthly-changes" className="text-[15px]/6 font-semibold text-label">
              What changes each month
            </h2>
            <p className="text-[13px]/5 text-label-secondary">
              Open a month for every record it moves.
            </p>
          </div>
          <ReportingBoundary name="safety-sms-outlook-changes" variant="compact">
            <MonthlyTimeline outlook={data} />
          </ReportingBoundary>
        </section>
        <OutlookRail
          outlook={data}
          companyName={company?.name ?? null}
          overviewHref={overviewHref}
        />
      </div>
    </div>
  );
}

const SEGMENT_LABEL: Record<string, string> = {
  combination: "tractor-trailers",
  straight: "straight trucks",
};

/** The right rail: how the measures work, FMCSA's redesign. */
function OutlookRail({
  outlook,
  companyName,
  overviewHref,
}: {
  outlook: SmsOutlook;
  companyName: string | null;
  overviewHref: string;
}) {
  const now = outlook.snapshots[0]?.denominators;
  const segment = SEGMENT_LABEL[outlook.segment] ?? outlook.segment;
  return (
    <aside className="flex min-w-0 flex-col gap-4 xl:w-[320px] xl:shrink-0">
      <SafetyRailCard title="How the measures work" className="bg-surface">
        <p>
          <b className="font-semibold">Unsafe Driving and Crash Indicator:</b> points ÷ (average
          power units × utilization).
          {now
            ? ` For ${companyName ?? "your company"} that’s ${now.avg_power_units.toFixed(1)} × ${now.utilization_factor.toFixed(2)} (${segment}).`
            : null}{" "}
          More trucks or miles lower them; clean inspections don’t.
        </p>
        <p>
          <b className="font-semibold">
            HOS, Vehicle Maintenance, Driver Fitness, Controlled Substances:
          </b>{" "}
          points ÷ time-weighted inspections. Each clean inspection lowers them.
        </p>
        <ul className="flex list-disc flex-col gap-1.5 pl-[18px] text-label-secondary">
          <li>
            Points = severity × time weight, out of service adds 2, capped at 30 per BASIC per
            inspection.
          </li>
          <li>Time weight 3 for 6 months, 2 up to a year, 1 up to 2 years.</li>
          <li>Average power units = (now + 6 months ago + 18 months ago) ÷ 3.</li>
          <li>
            Thresholds apply to percentiles, not measures: 65 for Unsafe Driving, HOS and Crash
            Indicator, 80 for the others. Percentiles depend on other carriers, so Rooler doesn’t
            project them;{" "}
            <ScopedLink href={overviewHref} className="font-medium text-primary hover:underline">
              the overview shows today’s percentiles
            </ScopedLink>
            .
          </li>
        </ul>
      </SafetyRailCard>
      <SafetyRailCard title="FMCSA’s redesign" className="bg-surface">
        <p>
          FMCSA has announced a new SMS with compliance categories, violation groups and severity 1
          or 2. Its June 2026 method still uses these BASICs. When FMCSA switches, the outlook
          switches with it.
        </p>
      </SafetyRailCard>
    </aside>
  );
}
