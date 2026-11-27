"use client";

import type {
  CarrierCrashesResponse,
  CarrierInspectionsResponse,
  CarrierLive,
  CarrierSafetyResponse,
  CarrierSmsResponse,
  InspectionRate,
  InsuranceLine,
  SmsBasic,
} from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconAlertTriangle, IconArrowRight, IconInfoCircle } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import {
  useCarrierCrashesQuery,
  useCarrierInspectionsQuery,
  useCarrierSafetyQuery,
  useCarrierSmsQuery,
} from "../../hooks";
import {
  DASH,
  dash,
  formatCount,
  formatDate,
  formatPercent,
  formatUsdCompact,
  liveStatusMessage,
} from "../../lib";
import type { CarrierSectionProps } from "../../model";
import {
  BackendNote,
  FmcsaQueryState,
  RoolerEstimateLabel,
  SectionSkeleton,
  SourceCaption,
} from "../common";
import {
  clampPercent,
  nationalAverageTooltip,
  oosScaleMax,
  oosTone,
  type Tone,
} from "./overview-format";
import { OverviewCard, Pill, StatTile, TONE_BAR, TONE_TEXT } from "./overview-ui";

/** Must stay assignable from {@link CarrierSectionProps} — the section registry renders it. */
export type OverviewSectionProps = CarrierSectionProps;

/**
 * Overview: §7 / §8 24-month headline numbers, §2 live status (allowed to
 * operate, authority, insurance on file), §3 OOS rates vs FMCSA's national
 * averages, §10 SMS BASICs with percentile bars. Each source is its own card
 * so one failing FMCSA call doesn't blank the tab. §3 `basics` are stale for
 * many carriers and are not shown — §10 replaces them.
 */
export function OverviewSection({ dotNumber, profile, onOpenSection }: OverviewSectionProps) {
  // /safety 503s without a key and 404s when FMCSA live has no such DOT — only ask when it can answer.
  const liveConfigured =
    profile !== null && (profile.live_status === "ok" || profile.live_status === "unavailable");
  const inspections = useCarrierInspectionsQuery(dotNumber, { limit: 1 });
  const crashes = useCarrierCrashesQuery(dotNumber, { limit: 1 });
  const safety = useCarrierSafetyQuery(dotNumber, { enabled: liveConfigured });
  const sms = useCarrierSmsQuery(dotNumber);

  const live = profile?.live ?? null;
  const liveMessage = profile && !live ? liveStatusMessage(profile.live_status) : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <OverviewCard
          title="Inspections · last 24 months"
          trailing={
            <OpenLink label="All inspections" onClick={() => onOpenSection("inspections")} />
          }
        >
          <FmcsaQueryState query={inspections} compactError loading={<SectionSkeleton rows={1} />}>
            {(data) => <InspectionHeadline data={data} />}
          </FmcsaQueryState>
        </OverviewCard>
        <OverviewCard
          title="Crashes · last 24 months"
          trailing={<OpenLink label="All crashes" onClick={() => onOpenSection("crashes")} />}
        >
          <FmcsaQueryState query={crashes} compactError loading={<SectionSkeleton rows={1} />}>
            {(data) => <CrashHeadline data={data} />}
          </FmcsaQueryState>
        </OverviewCard>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <OverviewCard title="Live status">
          {profile === null ? (
            <SectionSkeleton rows={2} />
          ) : live ? (
            <LiveStatus live={live} />
          ) : (
            <p className="text-sm text-label-secondary">{liveMessage ?? DASH}</p>
          )}
          {liveConfigured ? (
            // `loading={false}`: no second skeleton under the live block while /safety loads.
            <FmcsaQueryState query={safety} compactError loading={false} className="mt-3">
              {(data) => <SafetyExtras data={data} />}
            </FmcsaQueryState>
          ) : null}
        </OverviewCard>

        <OverviewCard
          title="Out-of-service rates"
          trailing={live ? <AverageHint years={live.inspections.national_average_years} /> : null}
        >
          {profile === null ? (
            <SectionSkeleton rows={2} />
          ) : live ? (
            <OosRates live={live} />
          ) : (
            <p className="text-sm text-label-secondary">{liveMessage ?? DASH}</p>
          )}
        </OverviewCard>
      </div>

      <OverviewCard title="SMS BASICs">
        <FmcsaQueryState query={sms} compactError>
          {(data) => <SmsBasics data={data} />}
        </FmcsaQueryState>
      </OverviewCard>
    </div>
  );
}

function OpenLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type="button" variant="link" size="sm" className="h-auto px-0" onClick={onClick}>
      {label}
      <IconArrowRight className="size-3.5" aria-hidden />
    </Button>
  );
}

// ── §7 / §8 headlines ────────────────────────────────────────────────

function InspectionHeadline({ data }: { data: CarrierInspectionsResponse }) {
  const s = data.summary;
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile label="Inspections" value={formatCount(s.inspections)} />
        <StatTile
          label="OOS rate"
          value={formatPercent(s.out_of_service_rate)}
          caption={`${formatCount(s.with_out_of_service)} with OOS`}
        />
        <StatTile
          label="Violations"
          value={formatCount(s.violations)}
          caption={`${formatCount(s.with_violations)} inspections`}
        />
        <StatTile
          label="Clean rate"
          value={formatPercent(s.clean_rate)}
          caption={
            s.clean_inspections !== undefined ? `${formatCount(s.clean_inspections)} clean` : null
          }
        />
      </div>
      <p className="text-xs text-label-tertiary">
        Driver OOS {formatPercent(s.driver_out_of_service_rate)} of{" "}
        {formatCount(s.driver_inspections)} · Vehicle OOS{" "}
        {formatPercent(s.vehicle_out_of_service_rate)} of {formatCount(s.vehicle_inspections)} ·
        since {formatDate(s.window_start)}
      </p>
      {s.clean_rate_definition ? (
        <p className="text-xs text-label-tertiary">{s.clean_rate_definition}</p>
      ) : null}
    </div>
  );
}

function CrashHeadline({ data }: { data: CarrierCrashesResponse }) {
  const s = data.summary;
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile label="Crashes" value={formatCount(s.crashes)} />
        <StatTile
          label="Fatal"
          value={formatCount(s.fatal_crashes)}
          caption={`${formatCount(s.fatalities)} fatalities`}
          tone={s.fatal_crashes > 0 ? "negative" : undefined}
        />
        <StatTile
          label="Injury"
          value={formatCount(s.injury_crashes)}
          caption={`${formatCount(s.injuries)} injuries`}
        />
        <StatTile label="Tow-away" value={formatCount(s.tow_away_crashes)} />
      </div>
      <p className="text-xs text-label-tertiary">since {formatDate(s.window_start)}</p>
    </div>
  );
}

// ── §2 live ──────────────────────────────────────────────────────────

const AUTHORITY_TONE: Record<string, Tone> = {
  active: "positive",
  inactive: "negative",
  none: "neutral",
};
const AUTHORITY_LABEL: Record<string, string> = {
  active: "Active",
  inactive: "Inactive",
  none: "Never held",
};

function LiveStatus({ live }: { live: CarrierLive }) {
  const authority = live.authority_status;
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2 text-sm">
      <dt className="text-label-tertiary">Allowed to operate</dt>
      <dd
        className={cn(
          "font-medium",
          live.allowed_to_operate === true && TONE_TEXT.positive,
          live.allowed_to_operate === false && TONE_TEXT.negative,
          live.allowed_to_operate == null && "text-label",
        )}
      >
        {dash(live.allowed_to_operate)}
      </dd>
      {live.out_of_service_date ? (
        <>
          <dt className="text-label-tertiary">Out of service since</dt>
          <dd className={cn("font-medium", TONE_TEXT.negative)}>
            {formatDate(live.out_of_service_date)}
          </dd>
        </>
      ) : null}
      <dt className="text-label-tertiary">Authority</dt>
      <dd className="flex flex-wrap gap-1.5">
        {(["common", "contract", "broker"] as const).map((kind) => {
          const value = authority[kind];
          return (
            <Pill key={kind} tone={value ? (AUTHORITY_TONE[value] ?? "neutral") : "neutral"}>
              <span className="capitalize">{kind}</span>:{" "}
              {value ? (AUTHORITY_LABEL[value] ?? value) : DASH}
            </Pill>
          );
        })}
      </dd>
      <dt className="text-label-tertiary">Insurance on file</dt>
      <dd className="flex flex-col gap-1">
        <InsuranceRow label="BIPD" line={live.insurance.bipd} />
        <InsuranceRow label="Bond" line={live.insurance.bond} />
        <InsuranceRow label="Cargo" line={live.insurance.cargo} />
      </dd>
      {live.mcs150_outdated !== null && live.mcs150_outdated !== undefined ? (
        <>
          <dt className="text-label-tertiary">MCS-150 outdated</dt>
          <dd className={cn(live.mcs150_outdated ? TONE_TEXT.caution : "text-label")}>
            {dash(live.mcs150_outdated)}
          </dd>
        </>
      ) : null}
    </dl>
  );
}

function InsuranceRow({ label, line }: { label: string; line: InsuranceLine }) {
  const required =
    line.required === true ? "required" : line.required === false ? "not required" : null;
  const missing =
    line.required === true &&
    typeof line.on_file_amount_usd === "number" &&
    typeof line.required_amount_usd === "number" &&
    line.on_file_amount_usd < line.required_amount_usd;
  return (
    <span className={cn("text-label", missing && TONE_TEXT.negative)}>
      <span className="font-medium">{label}</span> {formatUsdCompact(line.on_file_amount_usd)} on
      file
      {line.required_amount_usd !== null && line.required_amount_usd !== undefined
        ? ` · ${formatUsdCompact(line.required_amount_usd)} required`
        : required
          ? ` · ${required}`
          : ""}
    </span>
  );
}

/** §3-only extras: dockets / authority types and any out-of-service orders. */
function SafetyExtras({ data }: { data: CarrierSafetyResponse }) {
  const orders = data.safety.out_of_service_orders ?? [];
  const authorities = data.safety.authorities ?? [];
  if (orders.length === 0 && authorities.length === 0) return null;
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3 text-sm">
      {orders.length > 0 ? (
        <p className={cn("flex items-center gap-1.5 font-medium", TONE_TEXT.negative)}>
          <IconAlertTriangle className="size-4" aria-hidden />
          {orders.length === 1
            ? "1 out-of-service order on file"
            : `${formatCount(orders.length)} out-of-service orders on file`}
        </p>
      ) : null}
      {authorities.map((authority, index) => {
        const kinds = [
          authority.authorized_for_property ? "property" : null,
          authority.authorized_for_passenger ? "passenger" : null,
          authority.authorized_for_household_goods ? "household goods" : null,
          authority.authorized_for_broker ? "broker" : null,
        ].filter(Boolean);
        return (
          <p key={`${authority.prefix}-${authority.docket_number}-${index}`} className="text-label">
            <span className="font-medium">
              {[authority.prefix, authority.docket_number].filter(Boolean).join(" ") || DASH}
            </span>
            <span className="text-label-secondary">
              {" "}
              · authorized for {kinds.length > 0 ? kinds.join(", ") : DASH}
            </span>
          </p>
        );
      })}
      <SourceCaption source={data.source} fetchedAt={data.fetched_at} />
    </div>
  );
}

// ── §3 OOS rates ─────────────────────────────────────────────────────

function AverageHint({ years }: { years: string | null | undefined }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 text-xs text-label-tertiary"
          aria-label="About national averages"
        >
          <IconInfoCircle className="size-3.5" aria-hidden />
          vs national average
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{nationalAverageTooltip(years)}</TooltipContent>
    </Tooltip>
  );
}

function OosRates({ live }: { live: CarrierLive }) {
  const rows: { label: string; rate: InspectionRate }[] = [
    { label: "Driver", rate: live.inspections.driver },
    { label: "Vehicle", rate: live.inspections.vehicle },
    { label: "Hazmat", rate: live.inspections.hazmat },
  ];
  const max = oosScaleMax(rows.map((row) => row.rate));
  return (
    <div className="flex flex-col gap-3">
      {rows.map(({ label, rate }) => (
        <OosRow key={label} label={label} rate={rate} max={max} />
      ))}
    </div>
  );
}

function OosRow({ label, rate, max }: { label: string; rate: InspectionRate; max: number }) {
  const tone = oosTone(rate);
  const value = clampPercent(rate.out_of_service_rate);
  const average = clampPercent(rate.national_average);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
        <span className="font-medium text-label">{label}</span>
        <span className={cn("font-semibold", TONE_TEXT[tone])}>
          {formatPercent(rate.out_of_service_rate, 2)}
        </span>
        <span className="text-xs text-label-tertiary">
          national {formatPercent(rate.national_average, 2)} ·{" "}
          {formatCount(rate.out_of_service_inspections)} OOS of {formatCount(rate.inspections)}{" "}
          inspections
        </span>
      </div>
      <div className="relative h-2 rounded-full bg-surface-secondary">
        {value !== null ? (
          <div
            className={cn("h-2 rounded-full", TONE_BAR[tone])}
            style={{ width: `${(value / max) * 100}%` }}
          />
        ) : null}
        {average !== null ? (
          <div
            className="absolute -top-1 h-4 w-0.5 rounded-full bg-label"
            style={{ left: `${(average / max) * 100}%` }}
            title={`National average ${formatPercent(rate.national_average, 2)}`}
          />
        ) : null}
      </div>
    </div>
  );
}

// ── §10 SMS ──────────────────────────────────────────────────────────

function SmsBasics({ data }: { data: CarrierSmsResponse }) {
  if (!data.sms) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-label-secondary">
          No SMS data — this carrier isn&apos;t in FMCSA&apos;s SMS (no inspections in the last 24
          months).
        </p>
        <BackendNote note={data.note} />
      </div>
    );
  }
  const sms = data.sms;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-label-tertiary">
        <span className="capitalize">{sms.carrier_type}</span> carrier ·{" "}
        {formatCount(sms.inspections_total)} inspections in SMS
      </p>
      {sms.basics.length === 0 ? (
        <p className="text-sm text-label-secondary">{DASH}</p>
      ) : (
        <div className="flex flex-col divide-y divide-line">
          {sms.basics.map((basic) => (
            <SmsBasicRow key={basic.basic} basic={basic} />
          ))}
        </div>
      )}
      <BackendNote note={data.note} />
      <SourceCaption source={data.source} fetchedAt={data.fetched_at} />
    </div>
  );
}

function SmsBasicRow({ basic }: { basic: SmsBasic }) {
  const percentile = clampPercent(basic.percentile);
  const threshold = clampPercent(basic.intervention_threshold);
  const above = basic.above_threshold === true;
  const tone: Tone = above ? "negative" : "positive";
  return (
    <div className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-label">{basic.name}</span>
        {above ? (
          <Pill tone="negative">
            <IconAlertTriangle className="size-3.5" aria-hidden />
            Above threshold
          </Pill>
        ) : null}
        {basic.fmcsa_alert ? <Pill tone="negative">FMCSA alert</Pill> : null}
        {basic.acute_critical ? <Pill tone="caution">Acute / critical violation</Pill> : null}
        <span className="ml-auto flex items-center gap-2">
          {percentile !== null ? (
            <span className={cn("text-sm font-semibold", TONE_TEXT[tone])}>
              {formatPercent(basic.percentile)}
            </span>
          ) : null}
          {basic.percentile !== null && basic.percentile !== undefined ? (
            basic.percentile_source === "rooler_estimate" ? (
              <RoolerEstimateLabel tooltip="Rooler's ranking within FMCSA's peer group — FMCSA hides property carriers' percentiles by law." />
            ) : basic.percentile_source === "fmcsa" ? (
              <span className="text-xs text-label-tertiary">FMCSA percentile</span>
            ) : null
          ) : null}
        </span>
      </div>

      {percentile !== null ? (
        <div className="relative h-2 rounded-full bg-surface-secondary">
          <div
            className={cn("h-2 rounded-full", TONE_BAR[tone])}
            style={{ width: `${percentile}%` }}
          />
          {threshold !== null ? (
            <div
              className="absolute -top-1 h-4 w-0.5 rounded-full bg-label"
              style={{ left: `${threshold}%` }}
              title={`Intervention threshold ${basic.intervention_threshold}%`}
            />
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-label-secondary">{basic.percentile_note?.trim() || DASH}</p>
      )}

      <p className="text-xs text-label-tertiary">
        Measure {basic.measure !== null && basic.measure !== undefined ? basic.measure : DASH} ·{" "}
        {formatCount(basic.inspections_with_violation)} inspections with a violation · threshold{" "}
        {formatPercent(basic.intervention_threshold, 0)}
        {basic.peer_group ? ` · ${basic.peer_group}` : ""}
      </p>
    </div>
  );
}
