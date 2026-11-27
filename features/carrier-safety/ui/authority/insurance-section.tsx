"use client";

import type {
  CarrierInsuranceResponse,
  InsurancePolicy,
  RejectedInsuranceFiling,
} from "@/shared/api/generated/models";
import { IconAlertTriangle, IconShieldTick, IconXCircle } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { useCarrierInsuranceQuery } from "../../hooks";
import { DASH, dash, formatDate, formatUsd } from "../../lib";
import type { CarrierSectionProps } from "../../model";
import { BackendNote, FmcsaQueryState, HistoricalSection, SourceCaption } from "../common";
import {
  formatDocket,
  humanize,
  insuranceTypeLabel,
  lniSourceLabel,
  policyStatusLabel,
  policyStatusTone,
} from "./authority-format";
import { EmptyLine, Field, MetaChip, SectionCard, ShowMoreList, TonePill } from "./authority-ui";

/** Must stay assignable from {@link CarrierSectionProps} — the section registry renders it. */
export type InsuranceSectionProps = CarrierSectionProps;

/**
 * Insurance — §5: filings in force (a scheduled cancellation highlighted, the
 * backend `note` right under them), ended filings in a fold, then the filings
 * FMCSA rejected as a warning list.
 */
export function InsuranceSection({ dotNumber }: InsuranceSectionProps) {
  const query = useCarrierInsuranceQuery(dotNumber);
  return <FmcsaQueryState query={query}>{(data) => <InsuranceBody data={data} />}</FmcsaQueryState>;
}

function InsuranceBody({ data }: { data: CarrierInsuranceResponse }) {
  const rejected = data.rejected ?? [];
  return (
    <div className="flex flex-col gap-4">
      <SectionCard title="Current insurance" icon={IconShieldTick}>
        <div className="flex flex-col gap-3">
          <BackendNote note={data.note} />
          {data.current.length === 0 ? (
            <EmptyLine>No insurance filings in force.</EmptyLine>
          ) : (
            <div className="flex flex-col gap-2">
              {data.current.map((policy, index) => (
                <PolicyCard key={policyKey(policy, index)} policy={policy} />
              ))}
            </div>
          )}
        </div>
      </SectionCard>

      <HistoricalSection label="Ended filings" count={data.history.length} caption="newest first">
        <ShowMoreList items={data.history} className="flex flex-col gap-2">
          {(policy, index) => <PolicyCard key={policyKey(policy, index)} policy={policy} />}
        </ShowMoreList>
      </HistoricalSection>

      {rejected.length > 0 ? (
        <SectionCard
          title="Rejected filings"
          icon={IconXCircle}
          aside={<TonePill tone="negative">{rejected.length.toLocaleString("en-US")}</TonePill>}
        >
          <div className="flex flex-col gap-3">
            <p className="flex items-start gap-1.5 text-xs text-label-secondary">
              <IconAlertTriangle
                className="mt-0.5 size-3.5 shrink-0 text-accent-orange"
                aria-hidden
              />
              Filings FMCSA refused — a warning sign. Published for 2025 – May 2026 only.
            </p>
            <div className="divide-y divide-line">
              {rejected.map((filing, index) => (
                <RejectedRow key={`${filing.policy_number ?? ""}-${index}`} filing={filing} />
              ))}
            </div>
          </div>
        </SectionCard>
      ) : null}

      {data.truncated ? (
        <p className="text-xs text-label-tertiary">Some older filings are not shown.</p>
      ) : null}
      <SourceCaption source={data.source} fetchedAt={data.fetched_at} />
    </div>
  );
}

function policyKey(policy: InsurancePolicy, index: number): string {
  return `${policy.docket_number ?? ""}-${policy.policy_number ?? ""}-${policy.effective_date ?? ""}-${index}`;
}

function PolicyCard({ policy }: { policy: InsurancePolicy }) {
  const tone = policyStatusTone(policy.status);
  const scheduled = policy.status === "cancellation_scheduled";
  const ended = policy.status === "ended";
  const sources = policy.sources.map(lniSourceLabel).filter(Boolean).join(", ");

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-line px-3 py-3",
        scheduled && "border-accent-orange/40 bg-accent-orange/5",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-label">{policy.insurer ?? DASH}</span>
        {insuranceTypeLabel(policy.insurance_type) ? (
          <MetaChip>{insuranceTypeLabel(policy.insurance_type)}</MetaChip>
        ) : null}
        {policy.form ? <MetaChip>{policy.form}</MetaChip> : null}
        <TonePill tone={tone} className="ml-auto">
          {policyStatusLabel(policy.status)}
        </TonePill>
      </div>
      {scheduled ? (
        <p className="flex items-center gap-1.5 text-xs font-medium text-accent-orange">
          <IconAlertTriangle className="size-3.5" aria-hidden />
          In force until {formatDate(policy.cancellation_date)} — cancellation scheduled
        </p>
      ) : null}
      {policy.status === "pending" ? (
        <p className="text-xs text-label-secondary">
          Takes effect {formatDate(policy.effective_date)}
        </p>
      ) : null}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        <Field label="Coverage" value={formatUsd(policy.coverage_usd)} />
        <Field label="Policy" value={dash(policy.policy_number)} />
        <Field label="Effective" value={formatDate(policy.effective_date)} />
        <Field
          label={ended ? "Ended" : "Cancellation"}
          value={formatDate(policy.cancellation_date)}
        />
        {policy.underlying_limit_usd !== null && policy.underlying_limit_usd !== undefined ? (
          <Field label="Underlying limit" value={formatUsd(policy.underlying_limit_usd)} />
        ) : null}
        {policy.layer ? <Field label="Layer" value={policy.layer} /> : null}
        {ended ? <Field label="End reason" value={humanize(policy.end_reason) ?? DASH} /> : null}
        <Field label="Docket" value={formatDocket(policy.docket_number) ?? DASH} />
        {sources ? <Field label="Source" value={sources} /> : null}
      </dl>
    </div>
  );
}

function RejectedRow({ filing }: { filing: RejectedInsuranceFiling }) {
  const reasons = filing.reasons ?? [];
  return (
    <div className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-label">{filing.insurer ?? DASH}</span>
        {insuranceTypeLabel(filing.insurance_type) ? (
          <MetaChip>{insuranceTypeLabel(filing.insurance_type)}</MetaChip>
        ) : null}
        {filing.form ? <MetaChip>{filing.form}</MetaChip> : null}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        <Field label="Policy" value={dash(filing.policy_number)} />
        <Field label="Received" value={formatDate(filing.received_date)} />
        <Field label="Rejected" value={formatDate(filing.rejected_date)} />
        <Field label="Docket" value={formatDocket(filing.docket_number) ?? DASH} />
      </dl>
      {reasons.length > 0 ? (
        <ul className="flex flex-col gap-0.5 text-xs text-accent-red">
          {reasons.map((reason, index) => (
            <li key={`${reason}-${index}`}>{reason}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
