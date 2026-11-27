"use client";

import { useMemo, useState } from "react";

import type {
  AssociationFleetOverlap,
  AssociationFleetTransfer,
  AssociationStrength,
  CarrierAssociation,
  CarrierAssociationsResponse,
} from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { IconAlertTriangle, IconChevronDown, IconLink03, IconTruck01 } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { useCarrierAssociationsQuery } from "../../hooks";
import { DASH, formatCityState, formatCount, formatDate, formatPercent } from "../../lib";
import type { CarrierSectionProps } from "../../model";
import { BackendNote, FmcsaQueryState, SourceCaption } from "../common";
import {
  ASSOCIATION_KINDS,
  associationKindLabel,
  checkedValues,
  countsByKind,
  filterAssociations,
  humanize,
  isInactiveLookalike,
  sharedIdentityValues,
  transferDirectionLabel,
  type EventTone,
} from "./authority-format";
import { EmptyLine, Field, MetaChip, ShowMoreList, TonePill } from "./authority-ui";

/** Must stay assignable from {@link CarrierSectionProps} — the section registry renders it. */
export type AssociationsSectionProps = CarrierSectionProps;

const STRENGTHS: readonly AssociationStrength[] = ["strong", "medium", "weak"];

const STRENGTH_PILL_CLASS: Record<AssociationStrength, string> = {
  strong: "bg-accent-red/10 text-accent-red",
  medium: "bg-accent-violet/10 text-accent-violet",
  weak: "bg-surface-secondary text-label-secondary",
};

const STRENGTH_DOT_CLASS: Record<AssociationStrength, string> = {
  strong: "bg-accent-red",
  medium: "bg-accent-violet",
  weak: "bg-label-tertiary",
};

const STATUS_TONE: Record<string, EventTone | "warning"> = {
  active: "positive",
  inactive: "negative",
  pending: "warning",
};

/** Shared VINs listed before "+N more". */
const VIN_PREVIEW = 6;

/**
 * Associations — §11: other carriers sharing this one's VINs, phones, address,
 * officers or email (the chameleon-carrier check). Each row opens that carrier
 * in this tab; an inactive carrier sharing several details is highlighted; the
 * backend `note` ("leads, not proof") is always shown.
 */
export function AssociationsSection({
  dotNumber,
  profile,
  onOpenCarrier,
}: AssociationsSectionProps) {
  const query = useCarrierAssociationsQuery(dotNumber);
  return (
    <FmcsaQueryState query={query}>
      {(data) => (
        <AssociationsBody
          data={data}
          subjectStatus={profile?.profile.status}
          onOpenCarrier={onOpenCarrier}
        />
      )}
    </FmcsaQueryState>
  );
}

function AssociationsBody({
  data,
  subjectStatus,
  onOpenCarrier,
}: {
  data: CarrierAssociationsResponse;
  /** This carrier's own status — an inactive subject isn't the chameleon pattern. */
  subjectStatus: string | null | undefined;
  onOpenCarrier: AssociationsSectionProps["onOpenCarrier"];
}) {
  const [kind, setKind] = useState<string | null>(null);
  const [strengths, setStrengths] = useState<AssociationStrength[]>([]);

  const summary = data.summary ?? null;
  const connected = summary?.connected_companies ?? data.associations.length;
  const byKind = useMemo(() => countsByKind(summary?.by_kind), [summary?.by_kind]);
  const rows = useMemo(
    () => filterAssociations(data.associations, { kind, strengths }),
    [data.associations, kind, strengths],
  );
  const lookalikes = useMemo(
    () => data.associations.filter((row) => isInactiveLookalike(row, subjectStatus)).length,
    [data.associations, subjectStatus],
  );
  const checked = checkedValues(data.checked);

  const toggleStrength = (strength: AssociationStrength) =>
    setStrengths((current) =>
      current.includes(strength)
        ? current.filter((item) => item !== strength)
        : [...current, strength],
    );

  return (
    <div className="flex flex-col gap-4">
      {connected > 0 ? (
        <div
          role="status"
          className={cn(
            "flex items-start gap-2 rounded-xl px-4 py-3 text-sm",
            (summary?.strong ?? 0) > 0 || lookalikes > 0
              ? "bg-accent-red/10 text-accent-red"
              : "bg-surface-secondary text-label-secondary",
          )}
        >
          <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            This carrier shares VINs, addresses, phone numbers, officers or email addresses with{" "}
            {formatCount(connected)} other carrier{connected === 1 ? "" : "s"}. Review the
            connections below as part of your vetting.
          </span>
        </div>
      ) : null}
      <BackendNote note={data.note} />

      {summary ? <AssociationsSummary summary={summary} /> : null}

      {data.associations.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface px-4 py-6">
          <EmptyLine>No other carriers share this one&apos;s details.</EmptyLine>
        </div>
      ) : (
        <>
          {lookalikes > 0 ? (
            <p className="flex items-start gap-1.5 text-sm text-accent-red">
              <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              {formatCount(lookalikes)} inactive carrier{lookalikes === 1 ? "" : "s"} share
              {lookalikes === 1 ? "s" : ""} several details with this one — the pattern of a carrier
              re-registering under a new USDOT number.
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Matched on">
            <FilterChip active={kind === null} count={connected} onClick={() => setKind(null)}>
              All
            </FilterChip>
            {ASSOCIATION_KINDS.map((item) => {
              const count = byKind[item] ?? 0;
              return (
                <FilterChip
                  key={item}
                  active={kind === item}
                  count={count}
                  disabled={count === 0}
                  onClick={() => setKind(kind === item ? null : item)}
                >
                  {associationKindLabel(item)}
                </FilterChip>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Strength">
            {STRENGTHS.map((strength) => (
              <button
                key={strength}
                type="button"
                aria-pressed={strengths.includes(strength)}
                onClick={() => toggleStrength(strength)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-xs font-medium text-label-secondary",
                  strengths.includes(strength) && "border-label-tertiary text-label",
                )}
              >
                <span
                  className={cn("size-2 rounded-full", STRENGTH_DOT_CLASS[strength])}
                  aria-hidden
                />
                {humanize(strength)}
                {summary ? (
                  <span className="text-label-tertiary">{formatCount(summary[strength])}</span>
                ) : null}
              </button>
            ))}
            <span className="ml-auto text-xs text-label-tertiary">
              Showing {formatCount(rows.length)} of {formatCount(data.associations.length)}
            </span>
          </div>

          {rows.length === 0 ? (
            <EmptyLine>No connections match these filters.</EmptyLine>
          ) : (
            <ShowMoreList items={rows} className="flex flex-col gap-2">
              {(row) => (
                <AssociationRow
                  key={row.dot_number}
                  row={row}
                  lookalike={isInactiveLookalike(row, subjectStatus)}
                  onOpenCarrier={onOpenCarrier}
                />
              )}
            </ShowMoreList>
          )}
        </>
      )}

      {data.truncated ? (
        <p className="text-xs text-label-tertiary">
          A search hit its cap — more matches may exist
          {data.truncated_reasons && data.truncated_reasons.length > 0
            ? ` (${data.truncated_reasons.join(", ")})`
            : ""}
          .
        </p>
      ) : null}
      {checked.length > 0 ? (
        <p className="text-xs text-label-tertiary">
          Checked:{" "}
          {checked.map(({ key, values }) => `${humanize(key)} ${values.join(", ")}`).join(" · ")}
        </p>
      ) : null}
      <SourceCaption source={data.source} fetchedAt={data.fetched_at} />
    </div>
  );
}

function AssociationsSummary({
  summary,
}: {
  summary: NonNullable<CarrierAssociationsResponse["summary"]>;
}) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-3 lg:grid-cols-6">
      <Field label="Connected companies" value={formatCount(summary.connected_companies)} />
      <Field label="Connected by VIN" value={formatCount(summary.connected_by_vin)} />
      <Field
        label="Strong · medium · weak"
        value={`${formatCount(summary.strong)} · ${formatCount(summary.medium)} · ${formatCount(summary.weak)}`}
      />
      <Field
        label="VINs in other fleets"
        value={overlapText(
          summary.vins_seen_in_other_fleets,
          summary.vins_checked,
          summary.share_pct,
        )}
      />
      <Field label="Power units in other fleets" value={fleetOverlapText(summary.power_units)} />
      <Field label="Trailers in other fleets" value={fleetOverlapText(summary.trailers)} />
    </dl>
  );
}

/** "91/183 (49.7%)" — the share is omitted when the backend gave none. */
function overlapText(seen: number, checked: number, sharePct: number | null | undefined): string {
  const share = sharePct === null || sharePct === undefined ? "" : ` (${formatPercent(sharePct)})`;
  return `${formatCount(seen)}/${formatCount(checked)}${share}`;
}

function fleetOverlapText(overlap: AssociationFleetOverlap | null | undefined): string {
  if (!overlap) return DASH;
  return overlapText(overlap.seen_in_other_fleets, overlap.checked, overlap.share_pct);
}

function FilterChip({
  active,
  count,
  disabled = false,
  onClick,
  children,
}: {
  active: boolean;
  count: number;
  disabled?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-xs font-medium text-label-secondary disabled:opacity-50",
        active && "border-accent-violet/40 bg-accent-violet/10 text-accent-violet",
      )}
    >
      {children}
      {count > 0 ? (
        <span className="rounded-full bg-surface-secondary px-1.5 text-[11px] text-label">
          {formatCount(count)}
        </span>
      ) : null}
    </button>
  );
}

function AssociationRow({
  row,
  lookalike,
  onOpenCarrier,
}: {
  row: CarrierAssociation;
  lookalike: boolean;
  onOpenCarrier: AssociationsSectionProps["onOpenCarrier"];
}) {
  const [open, setOpen] = useState(false);
  const name = row.legal_name ?? `USDOT ${row.dot_number}`;

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn(
        "rounded-xl border border-line bg-surface",
        lookalike && "border-accent-red/40 bg-accent-red/5",
      )}
    >
      <div className="flex items-start gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <button
            type="button"
            onClick={() => onOpenCarrier(row.dot_number)}
            className="w-fit truncate text-left text-sm font-medium text-accent-violet hover:underline"
          >
            {name}
            {row.dba_name ? (
              <span className="font-normal text-label-secondary"> · DBA {row.dba_name}</span>
            ) : null}
          </button>
          <div className="flex flex-wrap items-center gap-2 text-xs text-label-secondary">
            <MetaChip>DOT {row.dot_number}</MetaChip>
            <span>{formatCityState(row.city, row.state)}</span>
            {row.established ? <span>Est. {formatDate(row.established)}</span> : null}
            {row.power_units !== null && row.power_units !== undefined ? (
              <span>{formatCount(row.power_units)} power units</span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {row.matched_on.map((kind) => (
              <MetaChip key={kind}>{associationKindLabel(kind)}</MetaChip>
            ))}
            {row.shared_vin_count ? (
              <span className="text-xs text-label-tertiary">
                {formatCount(row.shared_vin_count)} shared VIN
                {row.shared_vin_count === 1 ? "" : "s"}
              </span>
            ) : null}
          </div>
          {lookalike ? (
            <p className="flex items-center gap-1.5 text-xs font-medium text-accent-red">
              <IconAlertTriangle className="size-3.5" aria-hidden />
              Inactive carrier sharing several details with this one
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {row.strength ? (
            <span
              className={cn(
                "inline-flex h-5 items-center rounded-full px-2 text-[11px] leading-none font-semibold tracking-wide uppercase",
                STRENGTH_PILL_CLASS[row.strength],
              )}
            >
              {row.strength}
            </span>
          ) : null}
          {row.status ? (
            <TonePill tone={STATUS_TONE[row.status] ?? "neutral"}>{humanize(row.status)}</TonePill>
          ) : null}
          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label={open ? `Hide details for ${name}` : `Show details for ${name}`}
            >
              <IconChevronDown
                className={cn(
                  "size-4 text-label-tertiary transition-transform",
                  open && "rotate-180",
                )}
                aria-hidden
              />
            </Button>
          </CollapsibleTrigger>
        </div>
      </div>
      <CollapsibleContent className="border-t border-line px-4 py-3">
        <AssociationDetail row={row} />
      </CollapsibleContent>
    </Collapsible>
  );
}

function AssociationDetail({ row }: { row: CarrierAssociation }) {
  const identity = sharedIdentityValues(row);
  const vins = row.shared_vins ?? [];
  const hasVinStats = (row.shared_vin_count ?? 0) > 0;

  return (
    <div className="flex flex-col gap-4">
      {identity.length > 0 ? (
        <div className="flex flex-col gap-1">
          <p className="text-xs text-label-tertiary">Shared details</p>
          <ul className="flex flex-wrap gap-1.5">
            {identity.map((value) => (
              <li
                key={value}
                className="rounded-md bg-surface-secondary px-2 py-1 text-xs text-label"
              >
                {value}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {hasVinStats ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-6">
          <Field label="Shared VINs" value={formatCount(row.shared_vin_count)} />
          <Field label="Shared power units" value={formatCount(row.shared_power_units)} />
          <Field label="Shared trailers" value={formatCount(row.shared_trailers)} />
          <Field label="VIN evidence" value={humanize(row.vin_strength) ?? DASH} />
          <Field label="First seen there" value={formatDate(row.shared_vins_first_seen)} />
          <Field label="Last seen there" value={formatDate(row.shared_vins_last_seen)} />
        </dl>
      ) : null}

      {vins.length > 0 ? <SharedVins vins={vins} /> : null}

      {row.fleet_transfer ? <FleetTransfer transfer={row.fleet_transfer} /> : null}

      {identity.length === 0 && vins.length === 0 && !row.fleet_transfer ? (
        <EmptyLine>No shared values listed.</EmptyLine>
      ) : null}
    </div>
  );
}

function SharedVins({ vins }: { vins: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? vins : vins.slice(0, VIN_PREVIEW);
  const rest = vins.length - shown.length;
  return (
    <div className="flex items-start gap-3">
      <span className="flex shrink-0 items-center gap-1.5 text-xs text-label-secondary">
        <IconTruck01 className="size-4" aria-hidden />
        {formatCount(vins.length)} shared VIN{vins.length === 1 ? "" : "s"}
      </span>
      <p className="min-w-0 font-mono text-xs break-all text-accent-violet">
        {shown.join(", ")}
        {rest > 0 ? (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="ml-1.5 font-sans text-label-secondary hover:underline"
          >
            +{formatCount(rest)} more
          </button>
        ) : null}
      </p>
    </div>
  );
}

function FleetTransfer({ transfer }: { transfer: AssociationFleetTransfer }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line p-3">
      <div className="flex flex-wrap items-center gap-2">
        <IconLink03 className="size-4 text-label-secondary" aria-hidden />
        <span className="text-sm font-medium text-label">Fleet transfer</span>
        {transfer.bulk ? (
          <TonePill tone="negative">Bulk — 3+ vehicles within 90 days</TonePill>
        ) : null}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-5">
        <Field label="Direction" value={transferDirectionLabel(transfer.direction) ?? DASH} />
        <Field label="Moved to them" value={formatCount(transfer.vins_out)} />
        <Field label="Moved from them" value={formatCount(transfer.vins_in)} />
        <Field label="First arrival" value={formatDate(transfer.first_arrived_on)} />
        <Field label="Last arrival" value={formatDate(transfer.last_arrived_on)} />
      </dl>
      {transfer.transfers.length > 0 ? (
        <ShowMoreList items={transfer.transfers} step={10} className="divide-y divide-line">
          {(item, index) => (
            <div
              key={`${item.vin}-${index}`}
              className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-1.5 text-xs text-label-secondary"
            >
              <span className="font-mono text-label">{item.vin}</span>
              <span>{item.direction === "in" ? "Moved from them" : "Moved to them"}</span>
              <span>
                left {formatDate(item.left_on)} · arrived {formatDate(item.arrived_on)}
              </span>
            </div>
          )}
        </ShowMoreList>
      ) : null}
    </div>
  );
}
