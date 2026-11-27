"use client";

import { useState } from "react";
import { SAFETY_TONE_CLASSES } from "@/entities/safety";
import type { SmsAlert, SmsOverviewResponse } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { IconAlertTriangle } from "@/shared/ui/icons";
import { useClearOwnPercentilesMutation, useSmsSnapshotDate } from "../hooks/use-sms-record";
import { shortMonthYear } from "../lib/outlook-dates";
import { measureTrendSentence, type MergedBasic, type Verdict } from "../lib/overview-model";
import { inspectionSummaryCards, recordDay } from "../lib/record-display";
import { OwnPercentilesDialog } from "./own-percentiles-dialog";
import { TextButton } from "./record-bits";

/**
 * The page's opening panel: the one sentence that matters (the first category
 * over its threshold and where its measure is heading, or that every category
 * is under), every further alert under it, the data source and the
 * percentile source on the right, and the 24-month inspection figures in one
 * row. Replaces the first design's snapshot strip, alert rows and five count
 * cards — nothing they said is dropped.
 */
export function VerdictStrip({
  verdict,
  cards,
  overview,
  snapshotFallback,
  onSelectCategory,
}: {
  verdict: Verdict;
  /** The BASIC cards — each alert's banner adds where its measure is heading. */
  cards: readonly MergedBasic[];
  overview: SmsOverviewResponse | undefined;
  /** The outlook's `last_snapshot_date`, when there is no record to ask. */
  snapshotFallback: string | null | undefined;
  onSelectCategory: (recordKey: string) => void;
}) {
  const tone = SAFETY_TONE_CLASSES[verdict.tone];
  const stats = inspectionSummaryCards(overview?.inspections);
  const hasAlerts = verdict.alerts.length > 0;
  return (
    <section aria-label="Standing" className="flex flex-col gap-3">
      {hasAlerts ? (
        <div className="flex flex-col gap-2">
          {verdict.alerts.map((alert) => (
            <AlertBanner
              key={alert.category_key}
              alert={alert}
              trend={measureTrendSentence(
                cards.find((c) => c.record?.key === alert.category_key)?.outlook ?? null,
              )}
              onSelect={onSelectCategory}
            />
          ))}
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 className="flex items-start gap-2.5 text-lg/6 font-semibold text-label">
            <span aria-hidden className={cn("mt-2 size-2 shrink-0 rounded-full", tone.dot)} />
            <span>{verdict.headline}</span>
          </h2>
          {verdict.body ? (
            <p className="pl-[18px] text-sm/5 text-label-secondary">{verdict.body}</p>
          ) : null}
        </div>
      )}
      <DataSource overview={overview} snapshotFallback={snapshotFallback} />
      {stats.length > 0 ? (
        <dl className="grid grid-cols-2 divide-line rounded-xl border border-line sm:grid-cols-3 sm:divide-x xl:grid-cols-5">
          {stats.map((stat) => (
            <div key={stat.label} className="flex min-w-0 flex-col gap-0.5 px-4 py-2.5">
              <dt className="truncate text-xs/4 text-label-secondary">{stat.label}</dt>
              <dd className="flex flex-col">
                <span className="text-lg/6 font-semibold text-label tabular-nums">
                  {stat.value}
                </span>
                {stat.sub ? (
                  <span className="truncate text-xs/4 text-label-tertiary">{stat.sub}</span>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

/**
 * One category over its intervention threshold, as the red banner it was:
 * the server's title and body, where the outlook says its measure is heading,
 * and "See what drives it", which opens the category under the cards.
 */
function AlertBanner({
  alert,
  trend,
  onSelect,
}: {
  alert: SmsAlert;
  trend: string | null;
  onSelect: (recordKey: string) => void;
}) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-start gap-3 rounded-xl border border-accent-red/40 bg-accent-red/10 px-4 py-3"
    >
      <IconAlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0 text-accent-red" />
      <div className="flex min-w-0 flex-1 basis-[320px] flex-col gap-0.5">
        <span className="text-sm/5 font-semibold text-accent-red">{alert.title}</span>
        <span className="text-[13px]/5 text-label-secondary">
          {alert.body}
          {trend ? ` ${trend}` : ""}
        </span>
      </div>
      <TextButton onClick={() => onSelect(alert.category_key)} className="self-center">
        See what drives it
      </TextButton>
    </div>
  );
}

/**
 * The right column: "FMCSA SMS snapshot · Oct 13, 2026 · updates monthly",
 * then where the percentiles come from — Rooler's estimate, or the user's own
 * from their FMCSA login (the private view has no API) with "Enter yours" /
 * "Update" / "Clear" for `sms_percentile:update`; a stale set warns in orange.
 */
function DataSource({
  overview,
  snapshotFallback,
}: {
  overview: SmsOverviewResponse | undefined;
  snapshotFallback: string | null | undefined;
}) {
  const recordSnapshot = useSmsSnapshotDate();
  const canEdit = useCan(PERMISSIONS.SMS_PERCENTILE_UPDATE);
  const clear = useClearOwnPercentilesMutation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const snapshot = recordSnapshot ?? snapshotFallback ?? null;
  const own = overview?.own_percentiles;
  const status = own?.status ?? null;

  const onClear = async () => {
    try {
      await clear.mutateAsync();
      setConfirmClear(false);
    } catch (error) {
      logger.captureException(error, { source: "sms-record/clear-own-percentiles" });
      showApiErrorToast(error, "Couldn’t clear your percentiles.");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]/5">
      <p className="text-label-secondary">
        <span className="font-medium text-label">
          FMCSA SMS snapshot{snapshot ? ` · ${recordDay(snapshot)}` : ""}
        </span>
        <span> · updates monthly · 24 months of inspections and crashes</span>
      </p>
      {own ? (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span aria-hidden className="text-label-tertiary">
            ·
          </span>
          <span className="text-label-secondary">
            {status === "current"
              ? `Percentiles from your FMCSA login${own.snapshot_date ? ` · ${shortMonthYear(own.snapshot_date)}` : ""}${own.applies_until ? `, used until ${recordDay(own.applies_until)}` : ""}`
              : "Percentiles are Rooler’s estimate from FMCSA’s data"}
          </span>
          {canEdit ? (
            <>
              <TextButton onClick={() => setDialogOpen(true)}>
                {status === "none" ? "Enter yours" : "Update"}
              </TextButton>
              {status !== "none" ? (
                <TextButton onClick={() => setConfirmClear(true)} disabled={clear.isPending}>
                  Clear
                </TextButton>
              ) : null}
            </>
          ) : null}
        </p>
      ) : null}
      {status === "stale" ? (
        <p className="flex items-center gap-1.5 text-accent-orange">
          <IconAlertTriangle aria-hidden className="size-3.5 shrink-0" />
          {own?.message ?? "New SMS snapshot. Update your own percentiles."}
        </p>
      ) : null}
      {overview && dialogOpen ? (
        <OwnPercentilesDialog overview={overview} onClose={() => setDialogOpen(false)} />
      ) : null}
      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Clear your percentiles?"
        description="The cards go back to Rooler’s estimate until you enter them again."
        confirmLabel="Clear"
        onConfirm={() => void onClear()}
        isPending={clear.isPending}
      />
    </div>
  );
}
