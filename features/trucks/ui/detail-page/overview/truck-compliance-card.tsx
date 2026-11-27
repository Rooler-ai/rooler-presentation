"use client";

import { insuranceBoardHref, useCanReadCoverages } from "@/entities/insurance-coverage";
import type {
  ComplianceRowRead,
  ComplianceRowReadTone,
  TruckComplianceRead,
} from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { OutlineStatusBadge, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconArrowNarrowRight, IconShieldTick } from "@/shared/ui/icons";

import { useTruckInsuranceCoveragesQuery } from "../../../hooks/use-truck-insurance-coverages";
import { complianceLinkTarget } from "../../../lib/truck-overview";
import { OverviewCard } from "./overview-card";
import { useScopeKey } from "@/shared/tenancy";

/** The chip's colour per the server's tone; the summary counts warn + bad as "need action". */
const TONE_CLASS: Record<ComplianceRowReadTone, string> = {
  ok: "border-accent-green text-accent-green",
  warn: "border-accent-orange text-accent-orange",
  bad: "border-accent-red text-accent-red",
  info: "border-accent-blue text-accent-blue",
  muted: "text-label-secondary",
};

/** Figma 5864:91548: the row's action is a 32px round arrow, not an "Open" button. */
const ARROW_CLASS =
  "size-8 shrink-0 rounded-full border-line bg-surface-secondary p-0 text-label hover:bg-surface-tertiary";

function ArrowIcon() {
  return <IconArrowNarrowRight className="size-4" aria-hidden="true" />;
}

type RowProps = {
  row: ComplianceRowRead;
  truckUuid: string;
  documentsHref: string | null;
  onOpenIftaDecals?: () => void;
};

/**
 * The insurance row's "Open": Fleet · Insurance, on Notices while this truck
 * has an open notice (what needs doing), else Policies (`claim:read` or
 * `fleet_insurance:read`, `useCanReadCoverages`). Reads the Insurance card's query
 * (same key — no extra request; it is off without `fleet_insurance:read`).
 * Shown with either permission, as the page admits either; hidden with neither.
 */
function InsuranceRowAction({ truckUuid, label }: { truckUuid: string; label: string }) {
  const scopeKey = useScopeKey();
  const canReadNotices = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  const canReadCoverages = useCanReadCoverages();
  const { data } = useTruckInsuranceCoveragesQuery(truckUuid);
  if (!(canReadNotices || canReadCoverages) || !scopeKey) return null;
  return (
    <Button asChild variant="outline" className={ARROW_CLASS}>
      <ScopedLink href={insuranceBoardHref(data, { canReadCoverages })} aria-label={label}>
        <ArrowIcon />
      </ScopedLink>
    </Button>
  );
}

/** "Open" for a row whose `link` has somewhere to go on this app; nothing otherwise. */
function RowAction({ row, truckUuid, documentsHref, onOpenIftaDecals }: RowProps) {
  const scopeKey = useScopeKey();
  const { issuePageHref, workOrderPageHref } = useEntityDetailUrlOpeners();
  const target = complianceLinkTarget(row.link);
  if (!target) return null;

  const label = `Open ${row.label}`;
  if (target.kind === "ifta-decals") {
    if (!onOpenIftaDecals) return null;
    return (
      <Button
        variant="outline"
        className={ARROW_CLASS}
        aria-label={label}
        onClick={onOpenIftaDecals}
      >
        <ArrowIcon />
      </Button>
    );
  }
  if (target.kind === "insurance")
    return <InsuranceRowAction truckUuid={truckUuid} label={label} />;

  const href =
    target.kind === "documents-tab"
      ? documentsHref
      : target.kind === "issue"
        ? issuePageHref(target.uuid)
        : target.kind === "work_order"
          ? workOrderPageHref(target.uuid)
          : scopeKey
            ? `/safety/inspection/${target.uuid}`
            : null;
  if (!href) return null;

  return (
    <Button asChild variant="outline" className={ARROW_CLASS}>
      <ScopedLink href={href} aria-label={label}>
        <ArrowIcon />
      </ScopedLink>
    </Button>
  );
}

function ComplianceRow(props: RowProps) {
  const { row } = props;
  return (
    <li className="flex items-center gap-2 px-3 py-2">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <p className="text-sm/6 font-medium text-label">{row.label}</p>
          <OutlineStatusBadge
            label={row.chip}
            className={cn("shrink-0 leading-4.5", TONE_CLASS[row.tone])}
          />
        </div>
        <p className="text-xs/4.5 font-medium text-label-tertiary">
          {row.detail}
          {row.due_on && row.tone !== "ok" ? ` · due ${formatDate(row.due_on)}` : null}
        </p>
      </div>
      <RowAction {...props} />
    </li>
  );
}

/**
 * The truck's compliance card (§35, Figma 5864:91548): the server's ten rows —
 * roadside repairs, defects drivers reported, state permits, annual
 * inspection, IRP cab card, Form 2290, IFTA decals, insurance, ELD, tire
 * chains — in its order, one column: the row's name with its chip (in the
 * row's tone), what it found under it, and a round arrow where the row links
 * somewhere. The card takes the height its row gives it (beside Location &
 * tracking) and the list scrolls inside it; `className` sizes it. Rows waiting
 * on Section 37 come back muted "Not checked yet" and are shown as sent.
 */
export function TruckComplianceCard({
  truckUuid,
  compliance,
  documentsHref,
  onOpenIftaDecals,
  className,
}: {
  truckUuid: string;
  compliance: TruckComplianceRead;
  /** The truck's Documents tab, `?tab=` kept on this page; null when the member can't see it. */
  documentsHref: string | null;
  /** Opens the IFTA decals dialog; absent hides that row's arrow. */
  onOpenIftaDecals?: () => void;
  className?: string;
}) {
  const rows = compliance.rows;

  return (
    <OverviewCard icon={IconShieldTick} title="Compliance" className={cn("min-h-0", className)}>
      {rows.length === 0 ? (
        <p className="text-sm/5 font-medium text-label-tertiary">Nothing to check yet.</p>
      ) : (
        <ul
          aria-label={compliance.summary || "Compliance checks"}
          className="flex min-h-0 flex-1 flex-col divide-y divide-line overflow-y-auto rounded-2xl border border-line bg-surface"
        >
          {rows.map((row) => (
            <ComplianceRow
              key={row.key}
              row={row}
              truckUuid={truckUuid}
              documentsHref={documentsHref}
              onOpenIftaDecals={onOpenIftaDecals}
            />
          ))}
        </ul>
      )}
    </OverviewCard>
  );
}
