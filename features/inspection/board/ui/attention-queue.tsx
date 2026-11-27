"use client";

import { companyHref } from "@/entities/safety";
import type {
  AppSafetyInspectionsSchemasInspectionsDriverSummary as DriverSummary,
  AppSafetyInspectionsSchemasRecordsAttentionItem as AttentionItem,
  MatchCandidateRead,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink, showSuccessToast, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { OutlineStatusBadge } from "@/shared/ui/outline-status-badge";

import { AskedBlock, CandidateName, MatchReasonBlock } from "../../ui/matches/match-card-parts";
import {
  useConfirmInspectionMutation,
  useOpenNotOursDisputeMutation,
  useResolveMatchMutation,
} from "../hooks/use-board-mutations";
import {
  attentionActionLabel,
  attentionExplanation,
  attentionFacts,
  attentionHref,
  attentionPill,
  attentionTitle,
  confirmToast,
  linkDriverToast,
  parseAttentionAction,
  type ParsedAttentionAction,
} from "../lib/attention";
import { boardOutlineClass } from "./tone-classes";

/** The primary button of each kind; the others are secondary (outline). */
const PRIMARY_ACTIONS = new Set(["confirm", "open_dataqs_draft", "link_driver"]);

const PRIMARY_BUTTON = "h-9 rounded-[10px] px-3 shadow-none";
const OUTLINE_BUTTON = "h-9 rounded-[10px] border-line bg-surface px-3 shadow-none";
const DANGER_BUTTON = `${OUTLINE_BUTTON} text-accent-red`;

/** What a `driver_unknown` card's match buttons hand to the panel's dialogs. */
export interface MatchDialogTarget {
  matchUuid: string;
  /** The card's match; `null` on an older backend that sends the buttons alone. */
  match: MatchCandidateRead | null;
}

export interface AttentionQueueHandlers {
  /** "See what FMCSA has" — open the live FMCSA lookup for this inspection. */
  onSeeFmcsa: (inspectionUuid: string) => void;
  /** "Open truck … repairs" — open the close-out view. */
  onOpenRepairs: (inspectionUuid: string) => void;
  /** "Mark as ours" — open the reason dialog. */
  onMarkOurs: (inspectionUuid: string) => void;
  /** "Someone else…" — the driver picker (`POST …/resolve` with any driver). */
  onLinkOther: (target: MatchDialogTarget) => void;
  /** "Ask …" — text a candidate (confirm), or pick whom to text when the evidence named nobody. */
  onAskDriver: (target: MatchDialogTarget, driver: DriverSummary | null) => void;
  /** "Record their answer" — what the asked driver said. */
  onRecordAnswer: (target: MatchDialogTarget) => void;
  /** "Not ours" — dismiss the match card with a reason. */
  onDismiss: (target: MatchDialogTarget) => void;
}

/**
 * "Needs attention" (`GET /safety/inspections/attention`; Figma 6481:123711):
 * one card per open item, 6px apart — the title (a link to the inspection),
 * the reason under it, the status in an outline pill on the right, the facts
 * line in the tertiary grey, then the buttons the backend lists, each calling
 * the generated function its `actions[].path` names — the backend decides
 * what can be done, the board adds nothing of its own. A `driver_unknown`
 * card carries its "Needs a person" match (BAC-508): the evidence, who was
 * asked, and the candidates — each with its own Ask / Link — above the other
 * buttons. When buttons are hidden by the person's permissions the card says
 * so instead of going quiet. Hidden when there is nothing open.
 */
export function AttentionQueue({
  items,
  handlers,
}: {
  items: readonly AttentionItem[];
  handlers: AttentionQueueHandlers;
}) {
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1.5" aria-label="Needs attention">
      {items.map((item) => (
        <li key={item.uuid}>
          <AttentionCard item={item} handlers={handlers} />
        </li>
      ))}
    </ul>
  );
}

function AttentionCard({
  item,
  handlers,
}: {
  item: AttentionItem;
  handlers: AttentionQueueHandlers;
}) {
  const router = useScopedRouter();
  const canUpdate = useCan(PERMISSIONS.INSPECTION_UPDATE);
  const canDataQs = useCan(PERMISSIONS.DATAQS_WRITE);

  const confirm = useConfirmInspectionMutation();
  const resolve = useResolveMatchMutation();
  const openDispute = useOpenNotOursDisputeMutation();
  const busy = confirm.isPending || resolve.isPending || openDispute.isPending;

  const pill = attentionPill(item);
  const explanation = attentionExplanation(item);
  const match = item.match ?? null;

  const allowed = (parsed: ParsedAttentionAction): boolean => {
    switch (parsed.action) {
      case "open_dataqs_draft":
        return canDataQs;
      case "see_fmcsa":
      case "open_repairs":
        return true;
      default:
        // confirm, mark_ours and every match action write the inspection.
        return canUpdate;
    }
  };

  const parsedActions = (item.actions ?? [])
    .map(parseAttentionAction)
    .filter((parsed): parsed is ParsedAttentionAction => parsed !== null);
  const actions = parsedActions.filter(allowed);
  const hiddenByPermission = parsedActions.length - actions.length;

  const target = (parsed: ParsedAttentionAction): MatchDialogTarget => ({
    matchUuid: parsed.id,
    match: match?.uuid === parsed.id ? match : null,
  });

  const run = (parsed: ParsedAttentionAction, driver?: DriverSummary) => {
    switch (parsed.action) {
      case "link_driver": {
        const candidate = parsed.driver;
        if (!candidate) return;
        resolve.mutate(
          { matchUuid: parsed.id, driverUuid: candidate.uuid },
          {
            onSuccess: (updated) => showSuccessToast(linkDriverToast(candidate, updated.previews)),
          },
        );
        return;
      }
      case "link_other":
        handlers.onLinkOther(target(parsed));
        return;
      case "ask_driver":
        handlers.onAskDriver(
          target(parsed),
          driver ??
            (parsed.driver
              ? { uuid: parsed.driver.uuid, full_name: parsed.driver.fullName }
              : null),
        );
        return;
      case "record_answer":
        handlers.onRecordAnswer(target(parsed));
        return;
      case "dismiss":
        handlers.onDismiss(target(parsed));
        return;
      case "confirm":
        confirm.mutate(parsed.id, {
          onSuccess: (result) => showSuccessToast(confirmToast(result)),
        });
        return;
      case "open_dataqs_draft":
        openDispute.mutate(parsed.id, {
          onSuccess: (dispute) => router.push(companyHref(`/safety/disputes/${dispute.uuid}`)),
        });
        return;
      case "see_fmcsa":
        handlers.onSeeFmcsa(parsed.id);
        return;
      case "open_repairs":
        handlers.onOpenRepairs(parsed.id);
        return;
      case "mark_ours":
        handlers.onMarkOurs(parsed.id);
        return;
    }
  };

  const pendingFor = (parsed: ParsedAttentionAction): boolean => {
    switch (parsed.action) {
      case "link_driver":
        return resolve.isPending && resolve.variables?.driverUuid === parsed.driver?.uuid;
      case "confirm":
        return confirm.isPending;
      case "open_dataqs_draft":
        return openDispute.isPending;
      default:
        return false;
    }
  };

  // The candidates' own buttons: "Ask X" while the card may still ask (and the
  // backend named nobody in particular), "Link to X" from that candidate's action.
  const candidates = match?.candidates ?? [];
  const askAction = actions.find((parsed) => parsed.action === "ask_driver");
  const askPerCandidate =
    askAction && !askAction.driver && candidates.length > 0 ? askAction : null;
  const linkFor = (driver: DriverSummary) =>
    actions.find(
      (parsed) => parsed.action === "link_driver" && parsed.driver?.uuid === driver.uuid,
    );
  const rowActions = actions.filter(
    (parsed) =>
      !(
        parsed.action === "link_driver" && candidates.some((c) => c.uuid === parsed.driver?.uuid)
      ) && parsed !== askPerCandidate,
  );

  const buttonClass = (parsed: ParsedAttentionAction) =>
    parsed.action === "dismiss"
      ? DANGER_BUTTON
      : PRIMARY_ACTIONS.has(parsed.action)
        ? PRIMARY_BUTTON
        : OUTLINE_BUTTON;

  return (
    <article className="flex flex-col gap-1 rounded-xl border border-line bg-surface-card p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="text-sm/5 font-medium text-label">
            <ScopedLink href={attentionHref(item)} className="hover:underline">
              {attentionTitle(item)}
            </ScopedLink>
          </h3>
          {explanation ? (
            <p className="text-xs/4 font-medium text-label-secondary">{explanation}</p>
          ) : null}
        </div>
        {pill.text ? (
          <OutlineStatusBadge label={pill.text} className={boardOutlineClass(pill.tone)} />
        ) : null}
      </div>
      <p className="text-xs/5 font-medium text-label-tertiary">{attentionFacts(item)}</p>

      {match ? (
        <div className="flex flex-col gap-1.5 pt-1">
          {/* The reason text is the card's explanation above; here the evidence and the asked state. */}
          {match.reason && explanation !== match.reason ? <MatchReasonBlock match={match} /> : null}
          <AskedBlock match={match} />
          {candidates.length ? (
            <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
              {candidates.map((driver) => {
                const link = linkFor(driver);
                return (
                  <li
                    key={driver.uuid}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                  >
                    <CandidateName match={match} driver={driver} />
                    {askPerCandidate || link ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {askPerCandidate ? (
                          <Button
                            type="button"
                            variant="outline"
                            className="h-8 rounded-[10px] border-line bg-surface shadow-none"
                            disabled={busy}
                            onClick={() => run(askPerCandidate, driver)}
                          >
                            Ask {driver.full_name?.trim() || "them"}
                          </Button>
                        ) : null}
                        {link ? (
                          <Button
                            type="button"
                            className="h-8 rounded-[10px] shadow-none"
                            disabled={busy}
                            aria-busy={pendingFor(link) || undefined}
                            onClick={() => run(link)}
                          >
                            {attentionActionLabel(link, item)}
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}

      {hiddenByPermission > 0 ? (
        <p className="text-xs/5 font-medium text-label-secondary">
          Acting on it from here needs the inspection edit permission; the page still opens.
        </p>
      ) : null}
      {rowActions.length > 0 ? (
        <div className="flex flex-wrap gap-2 pt-1.5">
          {rowActions.map((parsed) => (
            <Button
              key={`${parsed.action}-${parsed.driver?.uuid ?? parsed.id}`}
              type="button"
              variant={PRIMARY_ACTIONS.has(parsed.action) ? "default" : "outline"}
              className={`${buttonClass(parsed)}${parsed.action === "dismiss" ? " ml-auto" : ""}`}
              disabled={busy}
              aria-busy={pendingFor(parsed) || undefined}
              onClick={() => run(parsed)}
            >
              {attentionActionLabel(parsed, item)}
            </Button>
          ))}
        </div>
      ) : null}
    </article>
  );
}
