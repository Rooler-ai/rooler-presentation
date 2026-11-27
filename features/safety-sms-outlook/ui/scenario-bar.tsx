"use client";

import { useId } from "react";
import type { SmsOutlook } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import {
  IconAlertTriangle,
  IconChevronDown,
  IconInfoCircle,
  IconMinus,
  IconPlus,
} from "@/shared/ui/icons";
import { disputeSub, powerUnitsSourceNote } from "../lib/outlook-cards";
import { monthName } from "../lib/outlook-dates";
import { onTheirWayItems } from "../lib/outlook-events";
import {
  CLEAN_INSPECTIONS_MAX,
  CLEAN_INSPECTIONS_MIN,
  POWER_UNITS_MAX,
  POWER_UNITS_MIN,
} from "../lib/outlook-params";

const stepButton =
  "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-label-secondary outline-none hover:bg-surface-tertiary hover:text-label focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent";

/** "[−] 6 [+] clean inspections a month" — one assumption, in a bordered pill. */
function Stepper({
  value,
  min,
  max,
  onChange,
  label,
  lessLabel,
  moreLabel,
  hint,
  changed,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
  lessLabel: string;
  moreLabel: string;
  /** The helper sentence, in the label's tooltip. */
  hint: string;
  /** Away from the default: the value reads in the accent colour. */
  changed: boolean;
}) {
  const labelId = useId();
  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className="flex h-10 items-center gap-0.5 rounded-lg border border-line bg-surface-card pr-3 pl-1"
    >
      <button
        type="button"
        className={stepButton}
        aria-label={lessLabel}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <IconMinus className="size-4" aria-hidden />
      </button>
      <span
        aria-live="polite"
        className={cn(
          "min-w-7 text-center text-sm/5 font-semibold tabular-nums",
          changed ? "text-primary" : "text-label",
        )}
      >
        {value}
      </span>
      <button
        type="button"
        className={stepButton}
        aria-label={moreLabel}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <IconPlus className="size-4" aria-hidden />
      </button>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            id={labelId}
            className="ml-1 cursor-default text-[13px]/5 text-label-secondary underline decoration-dotted decoration-label-quaternary underline-offset-4"
          >
            {label}
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-[280px]">{hint}</TooltipContent>
      </Tooltip>
    </div>
  );
}

/**
 * The scenario the outlook is drawn at, as one row over the BASIC cards:
 * clean inspections a month, power units from the next snapshot, the open
 * disputes assumed won (a popover), the records already on their way to FMCSA
 * (a popover), and "Back to your usual pace" once something moved. Every
 * change refetches the outlook; the cards' sparklines follow. The warning a
 * missing power-unit count raises stays on its own line.
 */
export function ScenarioBar({
  outlook,
  clean,
  powerUnits,
  assumeWon,
  canReadDisputes,
  onCleanChange,
  onPowerUnitsChange,
  onToggleDispute,
  onReset,
}: {
  outlook: SmsOutlook;
  clean: number;
  powerUnits: number;
  assumeWon: readonly string[];
  canReadDisputes: boolean;
  onCleanChange: (value: number) => void;
  onPowerUnitsChange: (value: number) => void;
  onToggleDispute: (uuid: string, won: boolean) => void;
  onReset: () => void;
}) {
  const { defaults } = outlook;
  const disputes = defaults.disputes ?? [];
  const sourceNote = powerUnitsSourceNote(defaults.power_units_source);
  const onTheWay = onTheirWayItems(outlook.events, outlook.today);
  const changed =
    clean !== defaults.clean_inspections_per_month ||
    powerUnits !== (defaults.power_units ?? POWER_UNITS_MIN) ||
    assumeWon.length > 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="flex cursor-default items-center gap-1 text-[13px]/5 font-medium text-label">
              Scenario
              <IconInfoCircle aria-hidden className="size-3.5 text-label-tertiary" />
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-[300px]">
            The next 12 months at this pace. New violations and crashes aren’t predicted: each adds
            its points the month FMCSA posts it.
          </TooltipContent>
        </Tooltip>
        <Stepper
          value={clean}
          min={CLEAN_INSPECTIONS_MIN}
          max={CLEAN_INSPECTIONS_MAX}
          onChange={onCleanChange}
          label="clean inspections a month"
          lessLabel="One fewer clean inspection a month"
          moreLabel="One more clean inspection a month"
          hint={`Your last 12 months: about ${defaults.clean_inspections_per_month} a month. Each one lowers HOS, Vehicle Maintenance, Driver Fitness and Controlled Substances; Unsafe Driving and Crash Indicator don’t move.`}
          changed={clean !== defaults.clean_inspections_per_month}
        />
        <Stepper
          value={powerUnits}
          min={POWER_UNITS_MIN}
          max={POWER_UNITS_MAX}
          onChange={onPowerUnitsChange}
          label={`power units from ${monthName(outlook.snapshots[1]?.date) || "the next snapshot"}`}
          lessLabel="One fewer power unit"
          moreLabel="One more power unit"
          hint={`Average power units today: ${defaults.avg_power_units.toFixed(1)}. New trucks count in slowly — the average takes now, 6 and 18 months ago.${sourceNote && defaults.power_units_source !== "none" ? ` ${sourceNote}` : ""}`}
          changed={powerUnits !== (defaults.power_units ?? POWER_UNITS_MIN)}
        />
        {canReadDisputes && disputes.length > 0 ? (
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="h-10 rounded-lg border-line px-3 text-[13px]/5 font-normal shadow-none"
              >
                <span
                  className={cn(
                    "font-semibold tabular-nums",
                    assumeWon.length > 0 && "text-primary",
                  )}
                >
                  {assumeWon.length}
                </span>
                <span className="text-label-secondary">
                  of {disputes.length} open {disputes.length === 1 ? "dispute" : "disputes"} won
                </span>
                <IconChevronDown aria-hidden className="size-4 text-label-tertiary" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[340px] p-3">
              <p className="pb-2 text-[13px]/5 font-medium text-label">Open disputes that win</p>
              <ul className="flex flex-col gap-1">
                {disputes.map((dispute) => {
                  const id = `dispute-${dispute.dispute_uuid}`;
                  return (
                    <li key={dispute.dispute_uuid} className="flex min-h-9 items-start gap-2.5">
                      <Checkbox
                        id={id}
                        className="mt-0.5 size-[18px]"
                        checked={assumeWon.includes(dispute.dispute_uuid)}
                        onCheckedChange={(checked) =>
                          onToggleDispute(dispute.dispute_uuid, checked === true)
                        }
                      />
                      <label htmlFor={id} className="flex cursor-pointer flex-col">
                        <span className="text-sm text-label">
                          {dispute.label ?? dispute.number ?? "Dispute"}
                        </span>
                        <span className="text-xs text-label-secondary">
                          {disputeSub(dispute, outlook.today)}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </PopoverContent>
          </Popover>
        ) : null}
        {onTheWay.length > 0 ? (
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="h-10 rounded-lg border-dashed border-line px-3 text-[13px]/5 font-normal text-label-secondary shadow-none"
              >
                {onTheWay.length} {onTheWay.length === 1 ? "record" : "records"} on their way to
                FMCSA
                <IconChevronDown aria-hidden className="size-4 text-label-tertiary" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[360px] p-3">
              <p className="pb-2 text-[13px]/5 text-label-secondary">
                Already known to Rooler, included the month FMCSA posts them:
              </p>
              <ul className="flex max-h-[260px] list-disc flex-col gap-1 overflow-y-auto pl-4 text-[13px]/5 text-label">
                {onTheWay.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        ) : null}
        {changed ? (
          <Button variant="link" className="h-10 px-2 text-[13px]/5" onClick={onReset}>
            Back to your usual pace
          </Button>
        ) : null}
      </div>
      {defaults.power_units_source === "none" && sourceNote ? (
        <p className="flex items-center gap-1.5 text-xs/4 text-accent-orange">
          <IconAlertTriangle aria-hidden className="size-3.5 shrink-0" />
          {sourceNote}
        </p>
      ) : null}
    </div>
  );
}
