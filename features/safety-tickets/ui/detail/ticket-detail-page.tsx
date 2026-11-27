"use client";

import { useMemo, useState } from "react";

import {
  CompensationsSection,
  useDecisionLockedCompensationsBySource,
} from "@/entities/compensations";
import {
  SafetyFactStrip,
  SafetyFactStripSkeleton,
  SafetyMainColumn,
  SafetyMainPanel,
  SafetyMainPanelSkeleton,
  SafetyMainRow,
  SafetyMainSection,
  SafetyRecordFrame,
  SafetyRecordRail,
  SafetyRecordRailCard,
  SafetyRecordRailSkeleton,
  SafetyToneChip,
} from "@/entities/safety";
import type { CitationAction, CitationRead } from "@/shared/api/generated/models";
import { useBreadcrumbLabel } from "@/shared/hooks";
import { isNotFoundError } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useSingleCompanyId } from "@/shared/tenancy";
import { ConfirmDialog, DetailSideCard, ScopedLink, useScopedRouter } from "@/shared/ui";
import { DetailTabColumns } from "@/shared/ui/activity-feed";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  CompactErrorFallback,
  NotInSelectionFallback,
  ReportingBoundary,
} from "@/shared/ui/error-boundary";
import { IconAttachment01, IconDotsHorizontal, IconEdit02, IconTrash01 } from "@/shared/ui/icons";

import { useDeleteCitationMutation } from "../../hooks/use-citation-mutations";
import { useCitationQuery } from "../../hooks/use-citation-queries";
import {
  TICKETS_HREF,
  citationTitle,
  courtTrackHref,
  outcomeLabel,
  outcomeTone,
} from "../../lib/citation-display";
import {
  ticketCourtRows,
  ticketFacts,
  ticketInfoRows,
  ticketResultRows,
} from "../../lib/citation-detail";
import {
  citationActionMap,
  citationHeaderActions,
  citationMenuActions,
  type CitationActionKey,
} from "../../model/citation-actions";
import { ticketReviewItems } from "../../model/ticket-review";
import { EditTicketDialog } from "../citation-dialogs";

import {
  AnswerLicenseActionDialog,
  ConvictionCallDialog,
  DecideSeriousnessDialog,
  DisqKindDialog,
  RecordResultDialog,
} from "../citation-decision-dialogs";
import { TicketFileViewButton } from "../ticket-file-field";
import { TicketChecksBanner } from "./ticket-checks-banner";
import { TicketRows } from "./ticket-panels";

/** The header's 36px outline buttons, as the other Safety record pages. */
const HEAD_BUTTON = "h-9 gap-1.5 rounded-[10px] border-line px-3 shadow-none";

/** The dialogs a header, banner or panel action opens. */
type OpenDialog =
  | "edit"
  | "result"
  | "conviction"
  | "confirm_mvr"
  | "seriousness"
  | "license_action"
  | "disq_kind"
  | "delete"
  | null;

const DIALOG_FOR: Partial<Record<CitationActionKey, Exclude<OpenDialog, null>>> = {
  edit: "edit",
  record_result: "result",
  correct_conviction_call: "conviction",
  decide_seriousness: "seriousness",
  confirm_on_mvr: "confirm_mvr",
  answer_license_action: "license_action",
  delete: "delete",
};

/**
 * The page header's buttons: exactly the ticket's `actions[]` that go in the
 * header (record the result, open the court track, correct the conviction
 * call, edit), then Delete in the overflow. `open_court_track` is a link to
 * Safety › Disputes' New dispute; the rest open their dialogs.
 */
function TicketHeaderActions({
  citation,
  actions,
  onOpen,
}: {
  citation: CitationRead;
  actions: ReadonlyMap<CitationActionKey, CitationAction>;
  onOpen: (dialog: Exclude<OpenDialog, null>) => void;
}) {
  const header = citationHeaderActions(actions);
  const menu = citationMenuActions(actions);
  if (header.length === 0 && menu.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {header.map((action, index) => {
        const primary = index === 0 && action.action !== "edit";
        if (action.action === "open_court_track") {
          return (
            <Button
              key={action.action}
              asChild
              variant={primary ? "default" : "outline"}
              className={HEAD_BUTTON}
            >
              <ScopedLink href={courtTrackHref(citation)}>{action.label}</ScopedLink>
            </Button>
          );
        }
        const dialog = DIALOG_FOR[action.action as CitationActionKey];
        if (!dialog) return null;
        return (
          <Button
            key={action.action}
            type="button"
            variant={primary ? "default" : "outline"}
            className={HEAD_BUTTON}
            onClick={() => onOpen(dialog)}
          >
            {action.action === "edit" ? <IconEdit02 className="size-4" aria-hidden /> : null}
            {action.label}
          </Button>
        );
      })}
      {menu.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="size-9 rounded-[10px] border-line p-0 shadow-none"
              aria-label="More actions"
            >
              <IconDotsHorizontal className="size-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            {menu.map((action) => (
              <DropdownMenuItem
                key={action.action}
                className="text-destructive focus:text-destructive"
                onSelect={() => {
                  const dialog = DIALOG_FOR[action.action as CitationActionKey];
                  if (dialog) onOpen(dialog);
                }}
              >
                <IconTrash01 className="mr-2 size-4" aria-hidden />
                {action.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}

/** Main: the checks, the ticket's facts, Court | Result, and the driver's charges. */
function TicketMain({
  citation,
  actions,
  onOpen,
  onDeleted,
}: {
  citation: CitationRead;
  actions: ReadonlyMap<CitationActionKey, CitationAction>;
  onOpen: (dialog: Exclude<OpenDialog, null>) => void;
  onDeleted: () => void;
}) {
  const facts = useMemo(() => ticketFacts(citation), [citation]);
  // "Charge the driver" records an approved pay decision, so its rows are
  // locked (handoff 12 §7): the section shows the lock, not Edit / Delete.
  const lockedCharges = useDecisionLockedCompensationsBySource(
    "citation",
    actions.has("charge_driver") ? citation.uuid : null,
    citation.driver?.uuid,
  );
  const courtRows = useMemo(() => ticketCourtRows(citation), [citation]);
  const resultRows = useMemo(() => ticketResultRows(citation), [citation]);
  const hasChecks = useMemo(
    () => ticketReviewItems(citation, actions).length > 0,
    [citation, actions],
  );

  return (
    <SafetyMainColumn>
      {hasChecks ? (
        <SafetyMainSection label="Needs review" name="safety-ticket-checks">
          <TicketChecksBanner
            citation={citation}
            actions={actions}
            onOpen={onOpen}
            onDeleted={onDeleted}
          />
        </SafetyMainSection>
      ) : null}
      <SafetyMainSection label="The ticket" name="safety-ticket-facts">
        <SafetyFactStrip label="The ticket" items={facts} />
      </SafetyMainSection>
      <SafetyMainRow>
        <SafetyMainPanel name="safety-ticket-court" title="Court and handling">
          <TicketRows rows={courtRows} />
        </SafetyMainPanel>
        <SafetyMainPanel
          name="safety-ticket-result"
          title="Result"
          chip={
            <SafetyToneChip
              label={outcomeLabel(citation.outcome)}
              tone={outcomeTone(citation.outcome)}
            />
          }
          grow={!actions.has("charge_driver")}
          footer={
            // The 383.51 Table 1 / 3 / 4 offense is the owner's call like the
            // seriousness: `PATCH disq_kind`, under the ticket's `edit`.
            actions.has("edit") ? (
              <Button
                type="button"
                variant="outline"
                className="h-8 w-fit rounded-[10px] border-line px-3 shadow-none"
                onClick={() => onOpen("disq_kind")}
              >
                {citation.disq_kind
                  ? "Change the disqualifying offense"
                  : "Set a disqualifying offense"}
              </Button>
            ) : null
          }
        >
          <TicketRows rows={resultRows} />
        </SafetyMainPanel>
      </SafetyMainRow>
      {/* "Charge the fine to the driver" — the compensation contract every
          source shares (`entities/compensations`), listed only when the
          server offers `charge_driver`. */}
      {actions.has("charge_driver") ? (
        <div className="flex flex-1 flex-col bg-surface">
          <ReportingBoundary name="safety-ticket-charges" variant="compact">
            {/* The section's own `px-4 py-3` → `p-3`, flush with the Safety panels above. */}
            <CompensationsSection
              source="citation"
              sourceUuid={citation.uuid}
              defaultDriver={citation.driver}
              lockedCompensationUuids={lockedCharges}
              className="p-3"
            />
          </ReportingBoundary>
        </div>
      ) : null}
    </SafetyMainColumn>
  );
}

/** The ticket's files (the read carries only their uuids): each opens in a new tab. */
function TicketFiles({ citation }: { citation: CitationRead }) {
  const files = [
    citation.ticket_file_uuid ? { label: "Ticket photo", uuid: citation.ticket_file_uuid } : null,
    citation.proof_file_uuid ? { label: "Court proof", uuid: citation.proof_file_uuid } : null,
  ].filter((file): file is { label: string; uuid: string } => file !== null);
  if (files.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1.5">
      {files.map((file) => (
        <li key={file.uuid} className="flex min-h-8 items-center gap-2 text-sm/5 font-medium">
          <IconAttachment01 className="size-4 shrink-0 text-label-tertiary" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-label">{file.label}</span>
          <TicketFileViewButton fileUuid={file.uuid} />
        </li>
      ))}
    </ul>
  );
}

/** The rail: Ticket info, the files, then the notes. */
function TicketRail({ citation }: { citation: CitationRead }) {
  const showCompany = useSingleCompanyId() === null;
  const rows = useMemo(() => ticketInfoRows(citation, { showCompany }), [citation, showCompany]);
  const hasFiles = Boolean(citation.ticket_file_uuid || citation.proof_file_uuid);
  return (
    <SafetyRecordRail>
      <SafetyRecordRailCard name="safety-ticket-info" grow={!citation.notes && !hasFiles}>
        <DetailSideCard title="Ticket info" contentClassName="gap-1.5">
          <TicketRows rows={rows} labelWidth="w-[172px]" />
        </DetailSideCard>
      </SafetyRecordRailCard>
      {hasFiles ? (
        <SafetyRecordRailCard name="safety-ticket-files" grow={!citation.notes}>
          <DetailSideCard title="Files">
            <TicketFiles citation={citation} />
          </DetailSideCard>
        </SafetyRecordRailCard>
      ) : null}
      {citation.notes ? (
        <SafetyRecordRailCard name="safety-ticket-notes" grow>
          <DetailSideCard title="Notes">
            <p className="text-sm/5 break-words whitespace-pre-line text-label">{citation.notes}</p>
          </DetailSideCard>
        </SafetyRecordRailCard>
      ) : null}
    </SafetyRecordRail>
  );
}

/** The page while the ticket loads. */
function TicketSkeleton() {
  return (
    <DetailTabColumns className="pt-1" rail={<SafetyRecordRailSkeleton rows={[9]} />}>
      <SafetyMainColumn busy>
        <div className="flex flex-col bg-surface p-3">
          <SafetyFactStripSkeleton count={4} />
        </div>
        <SafetyMainRow>
          <SafetyMainPanelSkeleton name="safety-ticket-court-skeleton" title="Court and handling" />
          <SafetyMainPanelSkeleton name="safety-ticket-result-skeleton" title="Result" grow />
        </SafetyMainRow>
      </SafetyMainColumn>
    </DetailTabColumns>
  );
}

/**
 * A ticket's page (`/safety/tickets/{uuid}`, handoff 14 §1): the Safety record
 * frame — the header (number or charge, the result chip, the buttons the
 * server lists), the checks that keep it from counting, the facts strip,
 * Court and handling | Result, the driver's charges, and the Ticket info rail.
 * Nothing on it is computed here: every status and button is the response's.
 */
export function TicketDetailPage({ uuid, backHref }: { uuid: string; backHref: string }) {
  const router = useScopedRouter();
  const canManage = useCan(PERMISSIONS.CITATION_MANAGE);
  const canApprovePay = useCan(PERMISSIONS.PAY_DECISION_APPROVE);
  const canWriteDataqs = useCan(PERMISSIONS.DATAQS_WRITE);
  const { data: citation, isPending, isError, error, refetch } = useCitationQuery(uuid);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const remove = useDeleteCitationMutation(uuid);

  const actions = useMemo(
    () =>
      citation
        ? citationActionMap(citation, { canManage, canApprovePay, canWriteDataqs })
        : new Map<CitationActionKey, CitationAction>(),
    [citation, canManage, canApprovePay, canWriteDataqs],
  );

  const title = citation ? citationTitle(citation) : "Ticket";
  useBreadcrumbLabel(uuid, citation ? title : undefined);

  const goToList = () => router.push(TICKETS_HREF);

  if (isError && isNotFoundError(error)) {
    return (
      <NotInSelectionFallback
        title="Ticket not found in the selected companies"
        backHref={TICKETS_HREF}
        className="flex-1"
      />
    );
  }

  if (isError || isPending || !citation) {
    return (
      <SafetyRecordFrame
        title="Ticket"
        backHref={backHref}
        actions={isError ? null : <Skeleton className="h-9 w-[180px] rounded-[10px]" />}
      >
        {isError ? (
          <CompactErrorFallback
            message="Couldn’t load this ticket."
            onRetry={() => void refetch()}
            className="m-4 h-16"
          />
        ) : (
          <TicketSkeleton />
        )}
      </SafetyRecordFrame>
    );
  }

  const close = (open: boolean) => {
    if (!open) setDialog(null);
  };

  return (
    <SafetyRecordFrame
      title={title}
      backHref={backHref}
      status={
        <SafetyToneChip
          label={outcomeLabel(citation.outcome)}
          tone={outcomeTone(citation.outcome)}
        />
      }
      actions={<TicketHeaderActions citation={citation} actions={actions} onOpen={setDialog} />}
    >
      <DetailTabColumns className="pt-1" rail={<TicketRail citation={citation} />}>
        <TicketMain citation={citation} actions={actions} onOpen={setDialog} onDeleted={goToList} />
      </DetailTabColumns>

      {actions.has("edit") ? (
        <EditTicketDialog citation={citation} open={dialog === "edit"} onOpenChange={close} />
      ) : null}
      {actions.has("record_result") ? (
        <RecordResultDialog citation={citation} open={dialog === "result"} onOpenChange={close} />
      ) : null}
      {actions.has("correct_conviction_call") ? (
        <ConvictionCallDialog
          citation={citation}
          open={dialog === "conviction"}
          onOpenChange={close}
        />
      ) : null}
      {actions.has("confirm_on_mvr") ? (
        <ConvictionCallDialog
          citation={citation}
          mode="confirm_on_mvr"
          open={dialog === "confirm_mvr"}
          onOpenChange={close}
        />
      ) : null}
      {actions.has("answer_license_action") ? (
        <AnswerLicenseActionDialog
          citation={citation}
          open={dialog === "license_action"}
          onOpenChange={close}
        />
      ) : null}
      {actions.has("edit") ? (
        <DisqKindDialog citation={citation} open={dialog === "disq_kind"} onOpenChange={close} />
      ) : null}
      {actions.has("decide_seriousness") ? (
        <DecideSeriousnessDialog
          citation={citation}
          open={dialog === "seriousness"}
          onOpenChange={close}
        />
      ) : null}
      {actions.has("delete") ? (
        <ConfirmDialog
          open={dialog === "delete"}
          onOpenChange={close}
          title="Delete this ticket?"
          description="It comes off the driver’s record here. A ticket a court track fights, or one with money written on it, can’t be deleted."
          confirmLabel="Delete"
          variant="destructive"
          isPending={remove.isPending}
          onConfirm={() =>
            remove.mutate(undefined, {
              onSuccess: () => {
                setDialog(null);
                goToList();
              },
            })
          }
        />
      ) : null}
    </SafetyRecordFrame>
  );
}
