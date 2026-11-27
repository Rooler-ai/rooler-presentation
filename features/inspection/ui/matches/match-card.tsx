"use client";

import { useState } from "react";

import type {
  AppSafetyInspectionsSchemasInspectionsDriverSummary as DriverSummary,
  MatchCandidateRead,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { OutlineStatusBadge, showApiErrorToast, showSuccessToast, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconMessageTextSquare, IconTruck01, IconUserPlus01, IconXCircle } from "@/shared/ui/icons";

import { useResolveMatchMutation } from "../../hooks/use-inspection-matches";
import {
  driverName,
  formatMatchPlace,
  formatReportedTime,
  formatViolationCount,
  hasSecondSeat,
  matchActions,
  matchKindLabel,
  matchSourceText,
  matchStatusLabel,
  matchStatusTextClass,
  orderCandidates,
  resolvedByName,
} from "../../lib/matches";
import { getInspectionLevelLabel } from "../../model";
import { MatchAnswerDialog } from "./match-answer-dialog";
import { AskDriverConfirm, AskedBlock, CandidateName, MatchReasonBlock } from "./match-card-parts";
import { MatchDismissDialog } from "./match-dismiss-dialog";
import { MatchLinkDialog } from "./match-link-dialog";
import { useScopeKey } from "@/shared/tenancy";

export interface MatchCardProps {
  match: MatchCandidateRead;
  /** The driver page this card sits on — that driver is the suggested one. Absent on the company queue. */
  driverUuid?: string;
}

/**
 * One "Needs a person" card (§33, `docs/guides/fleet/01-driver-inspections-matching.md`):
 * what was found and why no driver was linked, the drivers the evidence points
 * at with each one's score preview, and the actions — link a candidate or
 * someone else, text a candidate, record their answer, or dismiss. Resolved and
 * dismissed cards render read-only with who closed them (`resolved_by`; null
 * reads "by Rooler" — resolved automatically). Actions need `inspection:update`.
 */
export function MatchCard({ match, driverUuid }: MatchCardProps) {
  const scopeKey = useScopeKey();
  const canUpdate = useCan(PERMISSIONS.INSPECTION_UPDATE);

  const resolve = useResolveMatchMutation();
  const [linkingUuid, setLinkingUuid] = useState<string | null>(null);
  // The Ask dialog's open flag is separate from its target: closing clears only
  // the flag, so the text keeps the driver's name while the dialog animates out.
  const [askTarget, setAskTarget] = useState<DriverSummary | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [dialog, setDialog] = useState<"link" | "answer" | "dismiss" | null>(null);

  const { subject } = match;
  const kindLabel = matchKindLabel(subject.kind);
  const subjectWord = kindLabel.toLowerCase();
  const candidates = orderCandidates(match.candidates, driverUuid);
  const actions = matchActions(match.status, candidates.length);
  const editable = canUpdate && actions.canLink;
  const busy = resolve.isPending;

  const linkCandidate = (driver: DriverSummary) => {
    setLinkingUuid(driver.uuid);
    resolve.mutate(
      { matchUuid: match.uuid, body: { driver_uuid: driver.uuid, slot: "first" } },
      {
        onSuccess: () => showSuccessToast(`Linked the ${subjectWord} to ${driverName(driver)}.`),
        onError: (error) => showApiErrorToast(error, "Couldn't link the driver."),
        onSettled: () => setLinkingUuid(null),
      },
    );
  };

  const reportHref =
    subject.kind === "inspection" && scopeKey ? `/safety/inspection/${subject.uuid}` : null;
  const truckHref = match.truck && `/fleet/trucks/${match.truck.uuid}`;

  const time = formatReportedTime(subject.time);
  const place = formatMatchPlace(subject.location, subject.state);
  const level = subject.level ? getInspectionLevelLabel(subject.level) : null;
  const violations = formatViolationCount(subject.violation_count);
  const source = matchSourceText(subject.source);
  const askedName = driverName(match.asked_driver);

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      {/* What was found */}
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-label">
            <span className="rounded-md bg-surface-secondary px-1.5 py-0.5 text-xs text-label-secondary">
              {kindLabel}
            </span>
            {reportHref ? (
              <ScopedLink href={reportHref} className="truncate hover:underline">
                {subject.report_number || "No report number"}
              </ScopedLink>
            ) : (
              <span className="truncate">{subject.report_number || "No report number"}</span>
            )}
          </div>
          <p className="text-sm text-label-secondary">
            {[formatDate(subject.date), time, place].filter(Boolean).join(" · ")}
          </p>
        </div>
        <OutlineStatusBadge
          label={matchStatusLabel(match.status)}
          className={matchStatusTextClass(match.status)}
        />
      </header>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-label-secondary">
        {level ? <span>{level}</span> : null}
        {violations ? <span>{violations}</span> : null}
        {subject.out_of_service ? (
          <OutlineStatusBadge label="Out of service" className="text-accent-red" />
        ) : null}
        {match.truck ? (
          <span className="inline-flex items-center gap-1">
            <IconTruck01 className="size-4" aria-hidden="true" />
            {truckHref ? (
              <ScopedLink href={truckHref} className="text-label hover:underline">
                Truck {match.truck.truck_number || "—"}
              </ScopedLink>
            ) : (
              <span>Truck {match.truck.truck_number || "—"}</span>
            )}
          </span>
        ) : (
          <span>Truck not in Rooler</span>
        )}
        {source ? (
          <span>
            {source}
            {subject.found_at ? ` · ${formatDate(subject.found_at)}` : null}
          </span>
        ) : null}
      </div>

      {/* Why no driver was linked, and who was asked */}
      <MatchReasonBlock match={match} />
      <AskedBlock match={match} />

      {/* Closed: who / when / why */}
      {match.status === "resolved" ? (
        <p className="text-sm text-label">
          Linked to <span className="font-medium">{driverName(match.resolved_driver)}</span> by{" "}
          <span className="font-medium">{resolvedByName(match.resolved_by)}</span>
          {match.resolved_at ? ` · ${formatDateTime(match.resolved_at)}` : null}
        </p>
      ) : null}
      {match.status === "dismissed" ? (
        <p className="text-sm text-label">
          Dismissed by <span className="font-medium">{resolvedByName(match.resolved_by)}</span>
          {match.resolved_at ? ` · ${formatDateTime(match.resolved_at)}` : null}
          {match.dismiss_reason ? (
            <span className="text-label-secondary"> — {match.dismiss_reason}</span>
          ) : null}
        </p>
      ) : null}

      {/* Candidates */}
      {actions.canLink ? (
        candidates.length ? (
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
            {candidates.map((driver, index) => {
              const primary = driverUuid ? driver.uuid === driverUuid : index === 0;
              const name = driverName(driver);
              return (
                <li
                  key={driver.uuid}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                >
                  <CandidateName match={match} driver={driver} />
                  {editable ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {actions.canAsk ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-[10px]"
                          disabled={busy}
                          onClick={() => {
                            setAskTarget(driver);
                            setAskOpen(true);
                          }}
                        >
                          <IconMessageTextSquare className="size-4" aria-hidden="true" />
                          Ask {name}
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant={primary ? "default" : "outline"}
                        size="sm"
                        className={cn("h-8 rounded-[10px]", primary && "shadow-none")}
                        disabled={busy}
                        onClick={() => linkCandidate(driver)}
                      >
                        {linkingUuid === driver.uuid ? <Spinner className="size-4" /> : null}
                        Link to {name}
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-label-secondary">
            Rooler has no one to suggest: nobody had this truck that day, or the unit isn&apos;t in
            Rooler.
          </p>
        )
      ) : null}

      {/* Other actions */}
      {editable ? (
        <footer className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-[10px]"
            disabled={busy}
            onClick={() => setDialog("link")}
          >
            <IconUserPlus01 className="size-4" aria-hidden="true" />
            Someone else…
          </Button>
          {actions.canRecordAnswer ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-[10px]"
              disabled={busy}
              onClick={() => setDialog("answer")}
            >
              Record their answer
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="ml-auto h-8 rounded-[10px] text-accent-red"
            disabled={busy}
            onClick={() => setDialog("dismiss")}
          >
            <IconXCircle className="size-4" aria-hidden="true" />
            Not ours
          </Button>
        </footer>
      ) : null}

      {editable ? (
        <>
          <AskDriverConfirm
            open={askOpen}
            onOpenChange={setAskOpen}
            match={match}
            driver={askTarget}
          />
          <MatchLinkDialog
            open={dialog === "link"}
            onOpenChange={(open) => setDialog(open ? "link" : null)}
            matchUuid={match.uuid}
            subjectLabel={subjectWord}
            secondSeat={hasSecondSeat(subject.kind)}
          />
          <MatchAnswerDialog
            open={dialog === "answer"}
            onOpenChange={(open) => setDialog(open ? "answer" : null)}
            matchUuid={match.uuid}
            askedName={askedName}
          />
          <MatchDismissDialog
            open={dialog === "dismiss"}
            onOpenChange={(open) => setDialog(open ? "dismiss" : null)}
            matchUuid={match.uuid}
            subjectLabel={subjectWord}
          />
        </>
      ) : null}
    </article>
  );
}
