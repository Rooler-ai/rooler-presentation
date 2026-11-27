"use client";

import type { ReactNode } from "react";

import type { UnitCoverageStatus } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { OutlineStatusBadge, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconShield02 } from "@/shared/ui/icons";

import {
  INSURANCE_STATUS_TONE_CLASS,
  insuranceCoverageLine,
  insurancePolicyHref,
  insuranceStatusPill,
} from "../lib";

const QUIET_TEXT = "text-sm/5 font-medium text-label-tertiary";
const LINK_TEXT = "text-label underline-offset-2 hover:underline";

/**
 * The card's empty state: a shield, a title, one line and an optional action.
 * While the card is empty its header has no button, so the action lives here.
 */
function CoveragesEmpty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Empty className="gap-3 rounded-2xl border border-line p-6 md:p-6">
      <EmptyHeader className="gap-1">
        <EmptyMedia variant="icon" className="mb-1 bg-surface-tertiary text-label">
          <IconShield02 className="size-5" aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle className="text-base/5.5 font-semibold text-label">{title}</EmptyTitle>
        <EmptyDescription className="text-sm/5 font-medium text-label-secondary">
          {description}
        </EmptyDescription>
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  );
}

function ToPolicy({ policyUuid, children }: { policyUuid?: string | null; children: ReactNode }) {
  if (!policyUuid) return <>{children}</>;
  return (
    <ScopedLink href={insurancePolicyHref(policyUuid)} className={LINK_TEXT}>
      {children}
    </ScopedLink>
  );
}

function CoverageRow({ item }: { item: UnitCoverageStatus }) {
  const { coverage } = item;
  const pill = insuranceStatusPill(item.status);
  const line = insuranceCoverageLine(item);
  const heading = [coverage.label, coverage.insurer, coverage.policy_number]
    .filter(Boolean)
    .join(" · ");

  // Narrow: the heading as one joined line. Wide (the list's own width, a
  // full-width row): coverage | insurer | policy number as columns.
  return (
    <li className="flex items-start gap-3 p-3 @2xl:items-center">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm/4.5 font-semibold text-label @2xl:hidden">
          <ToPolicy policyUuid={coverage.policy_uuid}>{heading}</ToPolicy>
        </p>
        <div className="hidden min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)] gap-3 text-sm/5 @2xl:grid">
          <span className="truncate font-semibold text-label">
            <ToPolicy policyUuid={coverage.policy_uuid}>{coverage.label}</ToPolicy>
          </span>
          <span className="truncate font-medium text-label-secondary">
            {coverage.insurer || "—"}
          </span>
          <span className="truncate font-medium text-label-secondary">
            {coverage.policy_number || "—"}
          </span>
        </div>
        {line ? (
          <p
            className={cn(
              "text-sm/5 font-medium",
              line.overdue ? "text-accent-red" : "text-label-tertiary",
            )}
          >
            {line.text}
          </p>
        ) : null}
      </div>
      <OutlineStatusBadge
        wide
        label={pill.label}
        className={cn("shrink-0 leading-4.5", INSURANCE_STATUS_TONE_CLASS[pill.tone])}
      />
    </li>
  );
}

export interface UnitCoveragesProps {
  /** `GET /{trucks|trailers}/{uuid}/insurance/coverages`. */
  data: readonly UnitCoverageStatus[] | undefined;
  isPending: boolean;
  isError: boolean;
  unit: "truck" | "trailer";
  /** In the organization's pool: it has no company, so no policy can cover it (the API answers []). */
  isPool?: boolean;
}

/**
 * A truck or trailer on its company's policies in force: each coverage with
 * its insurer and policy number (linked to the policy), a pill for where the
 * unit stands, and the open notice or the schedule it was seen on.
 *
 * Only policies in force are listed, so an empty list means exactly that; a
 * pool unit says it has no company instead. A failed load is one quiet line.
 */
export function UnitCoverages({ data, isPending, isError, unit, isPool }: UnitCoveragesProps) {
  if (isPending) return <Skeleton className="h-16 rounded-2xl" />;
  if (isError || !data) {
    return <p className={QUIET_TEXT}>Couldn&apos;t load this {unit}&apos;s insurance status.</p>;
  }
  if (data.length === 0) {
    if (isPool) {
      return (
        <CoveragesEmpty
          title="In the unassigned pool"
          description={`Assign this ${unit} to a company to see its insurance.`}
        />
      );
    }
    return (
      <CoveragesEmpty
        title="Not on any policy"
        description={`No policy in force covers this ${unit} right now.`}
        action={
          <Button asChild variant="outline" className="h-8 px-3">
            <ScopedLink href="/fleet/insurance?tab=policies">Open in Insurance</ScopedLink>
          </Button>
        }
      />
    );
  }
  return (
    <ul className="@container divide-y divide-line rounded-2xl border border-line">
      {data.map((item) => (
        <CoverageRow key={item.coverage.uuid} item={item} />
      ))}
    </ul>
  );
}
