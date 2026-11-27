"use client";

import { useState, type ReactNode } from "react";

import type { PayDecisionRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { httpStatusOf } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatDateTime, formatMoney } from "@/shared/lib/format";
import { ReportingBoundary, ScopedLink, StatusBadge } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  KanbanCardDialog,
  KanbanCardDialogField,
  KanbanCardDialogLayout,
  KanbanCardDialogProperty,
  KanbanCardDialogRailSection,
  KanbanCardDialogSection,
  KanbanCardDialogSpinner,
  KanbanCardDialogTextBlock,
} from "@/shared/ui/kanban-card-dialog";

import { usePayDecisionDialog } from "../hooks/use-pay-decision-dialog";
import { usePayDecision, usePayDecisionCommand } from "../hooks/use-pay-decisions";
import {
  approvedDiffers,
  compensationLabel,
  computationLine,
  contractTypeLabel,
  coverageKindLabel,
  decidedLine,
  formatDecisionMoney,
  leaseCheckLine,
  minimumWageCheckLine,
  modeLabel,
  payDecisionStatusColor,
  readComputationRow,
} from "../lib/pay-decision-format";
import {
  ApproveDecisionDialog,
  approveConflictOf,
  ReasonDecisionDialog,
  ReverseDecisionDialog,
  type ApproveConflict,
} from "./pay-decision-forms";

const linkClass = "text-primary underline [text-underline-position:from-font] hover:opacity-80";
const muted = <span className="text-label-tertiary">—</span>;

/**
 * One pay decision as a dialog over the queue, opened by `?decision=<uuid>`
 * (`usePayDecisionDialog`): the board's record dialog (`KanbanCardDialog`).
 * What it is for and how the amount was reached on the left, its facts on the
 * right, and the commands the backend allows (`actions`) under them. Mount it
 * once per page.
 */
export function PayDecisionDialog() {
  const { decisionUuid, closeDecision } = usePayDecisionDialog();
  const { data: decision, isLoading, isError, error, refetch } = usePayDecision(decisionUuid);
  const loaded = Boolean(decisionUuid && decision && decision.uuid === decisionUuid);

  return (
    <KanbanCardDialog
      open={decisionUuid !== null}
      onClose={closeDecision}
      title={loaded && decision ? decision.title : "Pay decision"}
      titleAddon={
        loaded && decision ? (
          <StatusBadge
            label={decision.status_label}
            color={payDecisionStatusColor(decision.status)}
          />
        ) : null
      }
      loaded={loaded}
      size="xl"
    >
      {loaded && decision ? (
        <ReportingBoundary name="safety-pay-decision-dialog" variant="compact">
          <DecisionBody decision={decision} />
        </ReportingBoundary>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-10 text-sm/5 text-label-secondary">
          {httpStatusOf(error) === 404 ? (
            <p>
              This decision wasn&apos;t found. It may belong to a company that isn&apos;t selected.
            </p>
          ) : (
            <>
              <p>This decision couldn&apos;t be loaded.</p>
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-[10px]"
                onClick={() => void refetch()}
              >
                Try again
              </Button>
            </>
          )}
        </div>
      ) : isLoading || decisionUuid ? (
        <KanbanCardDialogSpinner />
      ) : null}
    </KanbanCardDialog>
  );
}

function DecisionBody({ decision }: { decision: PayDecisionRead }) {
  const computation = (decision.computation ?? []).map(readComputationRow);
  const leaseLine = leaseCheckLine(decision);
  const wageLine = minimumWageCheckLine(decision);
  return (
    <KanbanCardDialogLayout rail={<DecisionRail decision={decision} />}>
      <KanbanCardDialogTextBlock>
        <KanbanCardDialogField label="What">{decision.title}</KanbanCardDialogField>
        <KanbanCardDialogField label="Kind">{decision.kind_label}</KanbanCardDialogField>
        {decision.review_reason ? (
          <KanbanCardDialogField label="Needs review because">
            <span className="text-accent-orange">{decision.review_reason}</span>
          </KanbanCardDialogField>
        ) : null}
        {decision.reason ? (
          <KanbanCardDialogField label="Reason">
            <span className="whitespace-pre-wrap">{decision.reason}</span>
          </KanbanCardDialogField>
        ) : null}
        {leaseLine ? (
          <KanbanCardDialogField label="Lease checked">
            <span className="whitespace-pre-wrap">{leaseLine}</span>
          </KanbanCardDialogField>
        ) : null}
        {wageLine ? (
          <KanbanCardDialogField label="Minimum wage">
            <span className="whitespace-pre-wrap">{wageLine}</span>
          </KanbanCardDialogField>
        ) : null}
      </KanbanCardDialogTextBlock>

      <KanbanCardDialogSection title="How the amount was reached">
        {computation.length === 0 ? (
          <p className="text-sm/5 text-label-secondary">No computation recorded.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line text-sm/5 font-medium">
            {computation.map((row, index) => (
              <li
                // The rows have no id; their order is the computation's.
                key={index}
                className="flex items-start justify-between gap-4 py-2 first:pt-0 last:pb-0"
              >
                <span className="min-w-0 text-label">{computationLine(row)}</span>
                <span className="shrink-0 text-label tabular-nums">{formatMoney(row.amount)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center justify-between gap-4 border-t border-dashed border-line pt-2 text-sm/5 font-medium">
          <span className="text-label-secondary">Computed</span>
          <span className="text-label tabular-nums">
            {formatDecisionMoney(decision.computed_amount, decision.direction)}
          </span>
        </div>
      </KanbanCardDialogSection>

      <ReportingBoundary name="safety-pay-decision-actions" variant="compact">
        <DecisionActions decision={decision} />
      </ReportingBoundary>
    </KanbanCardDialogLayout>
  );
}

function Value({ children }: { children: ReactNode }) {
  return <span className="min-w-0 truncate text-right">{children}</span>;
}

/**
 * Where the decision comes from (`source_type` + `source_uuid`), as a link to
 * its page: the inspection, the incident file, or for a ladder step the
 * driver's page (the step has no page of its own). Null for anything else.
 */
function sourceLink(
  decision: PayDecisionRead,
  driverPageHref: (driverUuid: string) => string,
): { href: string; label: string } | null {
  const uuid = decision.source_uuid;
  switch (decision.source_type) {
    case "inspection":
      return uuid ? { href: `/safety/inspection/${uuid}`, label: "Open the inspection" } : null;
    case "incident_file":
      return uuid
        ? { href: `/safety/incident-files/${uuid}`, label: "Open the incident file" }
        : null;
    case "discipline_step":
      return decision.driver
        ? { href: driverPageHref(decision.driver.uuid), label: "The driver's discipline" }
        : null;
    default:
      return null;
  }
}

function DecisionRail({ decision }: { decision: PayDecisionRead }) {
  const { driverPageHref, claimPageHref } = useEntityDetailUrlOpeners();
  const { openDecision } = usePayDecisionDialog();
  const source = sourceLink(decision, driverPageHref);
  const decided = decidedLine(decision, formatDateTime);
  const mode = modeLabel(decision.mode, decision.total_installments);
  const compensation = compensationLabel(decision.compensation_table);

  return (
    <>
      <KanbanCardDialogRailSection>
        <KanbanCardDialogProperty label="Driver">
          {decision.driver ? (
            <ScopedLink
              href={driverPageHref(decision.driver.uuid)}
              className={cn("min-w-0 truncate", linkClass)}
            >
              {decision.driver.full_name ?? "Driver"}
            </ScopedLink>
          ) : (
            muted
          )}
        </KanbanCardDialogProperty>
        {source ? (
          <KanbanCardDialogProperty label="From">
            <ScopedLink href={source.href} className={cn("min-w-0 truncate", linkClass)}>
              {source.label}
            </ScopedLink>
          </KanbanCardDialogProperty>
        ) : null}
        {decision.vendor ? (
          <KanbanCardDialogProperty label="Vendor">
            <Value>{decision.vendor.name ?? "Vendor"}</Value>
          </KanbanCardDialogProperty>
        ) : null}
        <KanbanCardDialogProperty label="Occurred">
          <Value>{formatDate(decision.occurred_on)}</Value>
        </KanbanCardDialogProperty>
        <KanbanCardDialogProperty label="Contract that day" top>
          {decision.contract_type_at_event ? (
            <Value>{contractTypeLabel(decision.contract_type_at_event)}</Value>
          ) : (
            <span className="text-accent-orange">None found</span>
          )}
        </KanbanCardDialogProperty>
        <KanbanCardDialogProperty label="Due">
          <span className={cn("tabular-nums", decision.overdue && "text-accent-red")}>
            {formatDate(decision.due_on)}
            {decision.overdue ? " · overdue" : ""}
          </span>
        </KanbanCardDialogProperty>
        {decision.kind === "damage_share" && decision.coverage_kind ? (
          <KanbanCardDialogProperty label="Coverage">
            <Value>{coverageKindLabel(decision.coverage_kind)}</Value>
          </KanbanCardDialogProperty>
        ) : null}
        {decision.kind === "damage_share" && decision.claim_uuid ? (
          <KanbanCardDialogProperty label="Claim">
            <ScopedLink
              href={claimPageHref(decision.claim_uuid)}
              className={cn("min-w-0 truncate", linkClass)}
            >
              Open the claim
            </ScopedLink>
          </KanbanCardDialogProperty>
        ) : null}
        {decision.rule_version !== null && decision.rule_version !== undefined ? (
          <KanbanCardDialogProperty label="Rule version">
            <Value>{decision.rule_version}</Value>
          </KanbanCardDialogProperty>
        ) : null}
        {decision.status === "held" && decision.held_ref_uuid ? (
          <KanbanCardDialogProperty label="Waiting on">
            <ScopedLink
              href={`/safety/disputes/${decision.held_ref_uuid}`}
              className={cn("min-w-0 truncate", linkClass)}
            >
              {decision.held_by ?? "Open the dispute"}
            </ScopedLink>
          </KanbanCardDialogProperty>
        ) : null}
      </KanbanCardDialogRailSection>

      <KanbanCardDialogRailSection>
        <KanbanCardDialogProperty label="Computed">
          <span className="tabular-nums">
            {formatDecisionMoney(decision.computed_amount, decision.direction)}
          </span>
        </KanbanCardDialogProperty>
        {decision.approved_amount !== null && decision.approved_amount !== undefined ? (
          <KanbanCardDialogProperty label="Approved">
            <span className={cn("tabular-nums", approvedDiffers(decision) && "text-accent-orange")}>
              {formatDecisionMoney(decision.approved_amount, decision.direction)}
            </span>
          </KanbanCardDialogProperty>
        ) : null}
        {mode ? (
          <KanbanCardDialogProperty label="Taken as">
            <Value>{mode}</Value>
          </KanbanCardDialogProperty>
        ) : null}
        {compensation ? (
          <KanbanCardDialogProperty label="Written as" top>
            <span className="min-w-0 text-right">{compensation}</span>
          </KanbanCardDialogProperty>
        ) : null}
      </KanbanCardDialogRailSection>

      <KanbanCardDialogRailSection grow>
        <KanbanCardDialogProperty label="Decided" top>
          {decided ? <span className="min-w-0 text-right">{decided}</span> : muted}
        </KanbanCardDialogProperty>
        {decision.held_by ? (
          <KanbanCardDialogProperty label="Held by">
            <Value>{decision.held_by}</Value>
          </KanbanCardDialogProperty>
        ) : null}
        {decision.reversal_of_uuid ? (
          <KanbanCardDialogProperty label="Reverses">
            <button
              type="button"
              onClick={() => openDecision(decision.reversal_of_uuid ?? "")}
              className={cn("cursor-pointer", linkClass)}
            >
              The original decision
            </button>
          </KanbanCardDialogProperty>
        ) : null}
        <KanbanCardDialogProperty label="Proposed">
          <Value>{formatDate(decision.created_at)}</Value>
        </KanbanCardDialogProperty>
      </KanbanCardDialogRailSection>
    </>
  );
}

type DialogKind = "approve" | "waive" | "reopen" | "reverse";

/**
 * The commands the backend allows now — only those in `actions` (empty without
 * `pay_decision:approve`). "Approve $X" approves the computed amount in one
 * click; "Another amount" opens the approve form.
 */
function DecisionActions({ decision }: { decision: PayDecisionRead }) {
  const actions = decision.actions ?? [];
  const command = usePayDecisionCommand(decision.uuid);
  const { openDecision } = usePayDecisionDialog();
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  // How the approve form opens: "Another amount…", or the one-click approve's
  // lease / minimum-wage 409 (the computed amount kept, the 409 already shown).
  const [approveFrom, setApproveFrom] = useState<{
    amountChoice: "computed" | "other";
    conflict: ApproveConflict | null;
  }>({ amountChoice: "other", conflict: null });

  const approveAsComputed = () =>
    command.mutate(
      { command: "approve", body: {} },
      {
        onError: (error) => {
          const conflict = approveConflictOf(error);
          if (!conflict) return;
          setApproveFrom({ amountChoice: "computed", conflict });
          setDialog("approve");
        },
      },
    );

  if (actions.length === 0) return null;

  const close = (open: boolean) => {
    if (!open) setDialog(null);
  };
  const busy = command.isPending;

  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3">
      <div className="flex flex-wrap gap-2">
        {actions.includes("approve") ? (
          <>
            <Button
              type="button"
              className="h-9 rounded-[10px]"
              disabled={busy}
              onClick={approveAsComputed}
            >
              Approve {formatMoney(decision.computed_amount)}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-[10px]"
              disabled={busy}
              onClick={() => {
                setApproveFrom({ amountChoice: "other", conflict: null });
                setDialog("approve");
              }}
            >
              Another amount…
            </Button>
          </>
        ) : null}
        {actions.includes("waive") ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            disabled={busy}
            onClick={() => setDialog("waive")}
          >
            Waive
          </Button>
        ) : null}
        {actions.includes("reopen") ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            disabled={busy}
            onClick={() => setDialog("reopen")}
          >
            Reopen
          </Button>
        ) : null}
        {actions.includes("reverse") ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            disabled={busy}
            onClick={() => setDialog("reverse")}
          >
            Reverse
          </Button>
        ) : null}
      </div>

      {actions.includes("approve") ? (
        <ApproveDecisionDialog
          decision={decision}
          open={dialog === "approve"}
          onOpenChange={close}
          amountChoice={approveFrom.amountChoice}
          initialConflict={approveFrom.conflict}
        />
      ) : null}
      {actions.includes("waive") ? (
        <ReasonDecisionDialog
          decision={decision}
          command="waive"
          open={dialog === "waive"}
          onOpenChange={close}
        />
      ) : null}
      {actions.includes("reopen") ? (
        <ReasonDecisionDialog
          decision={decision}
          command="reopen"
          open={dialog === "reopen"}
          onOpenChange={close}
        />
      ) : null}
      {actions.includes("reverse") ? (
        <ReverseDecisionDialog
          decision={decision}
          open={dialog === "reverse"}
          onOpenChange={close}
          onReversed={(reversal) => openDecision(reversal.uuid)}
        />
      ) : null}
    </section>
  );
}
