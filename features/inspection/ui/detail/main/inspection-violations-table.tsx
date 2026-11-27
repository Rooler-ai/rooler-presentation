"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { CodeNotListedMark, isCodeNotListed, SafetyToneChip } from "@/entities/safety";
import type {
  CloseOutRead,
  InspectionRead,
  InspectionViolationRead,
  ViolationRepairRead,
} from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners, useUrlParam } from "@/shared/hooks";
import { logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan, usePermissions } from "@/shared/rbac";
import {
  ConfirmDialog,
  FormModal,
  HoverPrefetchLink,
  showApiErrorToast,
  showInfoToast,
  showSuccessToast,
  TruncatedText,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
import {
  IconArrowNarrowRight,
  IconCheck,
  IconDotsHorizontal,
  IconEdit02,
  IconFile06,
  IconPlus,
  IconTool01,
  IconTrash01,
} from "@/shared/ui/icons";

import { useDeleteViolationMutation, useInspectionViolationTickets } from "../../../hooks";
import {
  canRecordRepair,
  CLOSE_OUT_ANCHOR,
  CLOSE_OUT_REPAIR_PARAM,
  repairLinkRefusal,
} from "../../../lib/close-out";
import { violationRows, violationsHead, type ViolationRow } from "../../../lib/inspection-main";
import { CloseOutRepairDialog } from "../../close-out/close-out-repair-dialog";
import { CloseOutViolationRow } from "../../close-out/close-out-violation-row";
import { useOpenCloseOutFile } from "../../close-out/use-open-close-out-file";
import {
  ViolationFormDialog,
  ViolationTicketDialog,
  ticketPageHref,
  type ViolationFormMode,
} from "../../violations";

type FormState = { open: boolean; mode: ViolationFormMode; row: InspectionViolationRead | null };

const MUTED = <span className="text-label-tertiary">—</span>;

/**
 * The Main tab's violations (Figma 5985:72967): a title box — "Violations ·
 * {report number}", the repairs and how long the report is kept, the
 * close-out's state chip, "Add violation" — over one table of the report's
 * violations joined with their repairs: Code · Description · Unit · Out of
 * service · Points · Repair (Resolved ✓, or a red "Record repair" with → to
 * the open work order) and ⋮ (Repair details — who fixed it, the proof, the
 * driver's reports — "Create ticket" (`citation:manage`) or "Ticket {number}"
 * once one was written with it — and edit / delete the violation). A vehicle defect
 * still to repair tints its row red, as in the frame. The deep links of the
 * repairs land here: `#close-out` / `?section=repairs` scroll to it,
 * `?repair={violationUuid}` opens that violation's repair dialog.
 */
export function InspectionViolationsTable({
  inspection,
  closeOut,
  isLoading,
  focus = false,
}: {
  inspection: InspectionRead;
  closeOut: CloseOutRead | undefined;
  isLoading: boolean;
  /** `?section=repairs` — scroll here once the close-out loads. */
  focus?: boolean;
}) {
  const canUpdate = useCan(PERMISSIONS.INSPECTION_UPDATE);
  const canDelete = useCan(PERMISSIONS.INSPECTION_DELETE);
  const canManageTickets = useCan(PERMISSIONS.CITATION_MANAGE);
  const router = useScopedRouter();
  const tickets = useInspectionViolationTickets(inspection.uuid);
  const ticketsByViolation = tickets.byViolation;
  const [ticketFor, setTicketFor] = useState<InspectionViolationRead | null>(null);
  const { workOrderPageHref } = useEntityDetailUrlOpeners();
  const deleteMutation = useDeleteViolationMutation(inspection.uuid);
  const [form, setForm] = useState<FormState>({ open: false, mode: "create", row: null });
  const [deleteTarget, setDeleteTarget] = useState<InspectionViolationRead | null>(null);
  // The violation being repaired stays put while the modal fades out.
  const [repair, setRepair] = useState<{ open: boolean; row: ViolationRepairRead | null }>({
    open: false,
    row: null,
  });
  // "Repair details": who fixed it, the proof, the work order, the driver's reports.
  const [details, setDetails] = useState<{ open: boolean; row: ViolationRepairRead | null }>({
    open: false,
    row: null,
  });
  const { open: openFile, openingUuid } = useOpenCloseOutFile();

  const permissionsResolved = usePermissions() !== undefined;
  const scrollToRepairs = () =>
    document.getElementById(CLOSE_OUT_ANCHOR)?.scrollIntoView({ block: "start" });

  // `?repair={violationUuid}` (a work order's "Record the repair"): open its
  // dialog once the close-out and the permissions are in — a toast says why
  // when it can't — then drop the param so a refresh doesn't reopen it.
  const [repairParam, setRepairParam] = useUrlParam(CLOSE_OUT_REPAIR_PARAM, { method: "replace" });
  useEffect(() => {
    if (!repairParam || !closeOut || !permissionsResolved) return;
    const violation = closeOut.violations?.find((v) => v.uuid === repairParam);
    const refusal = repairLinkRefusal(closeOut, violation, canUpdate);
    if (refusal) showInfoToast(refusal);
    else if (violation) setRepair({ open: true, row: violation });
    scrollToRepairs();
    setRepairParam(null);
  }, [repairParam, closeOut, permissionsResolved, canUpdate, setRepairParam]);

  // `#close-out` / `focus`: the table mounts after the close-out loads, too late for the browser's own jump.
  const scrolled = useRef(false);
  useEffect(() => {
    if (!closeOut || scrolled.current) return;
    scrolled.current = true;
    if (focus || window.location.hash === `#${CLOSE_OUT_ANCHOR}`) scrollToRepairs();
  }, [closeOut, focus]);

  const rows = useMemo(() => violationRows(inspection, closeOut), [inspection, closeOut]);
  const head = violationsHead(inspection, closeOut);

  const columns = useMemo<ColumnDef<ViolationRow>[]>(
    () => [
      {
        id: "code",
        header: "Code",
        cell: ({ row }) =>
          isCodeNotListed(row.original.violation) ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <TruncatedText>{row.original.code}</TruncatedText>
              <CodeNotListedMark />
            </span>
          ) : (
            <TruncatedText>{row.original.code}</TruncatedText>
          ),
        size: 140,
        minSize: 110,
      },
      {
        id: "description",
        header: "Description",
        cell: ({ row }) =>
          row.original.description ? (
            <TruncatedText
              className={cn(
                row.original.repair === "removed" && "text-label-tertiary line-through",
              )}
            >
              {row.original.description}
            </TruncatedText>
          ) : (
            MUTED
          ),
        size: 400,
        minSize: 200,
      },
      {
        id: "unit",
        header: "Unit",
        cell: ({ row }) => <TruncatedText>{row.original.unit}</TruncatedText>,
        size: 140,
        minSize: 110,
      },
      {
        id: "oos",
        header: "Out of service",
        cell: ({ row }) => (row.original.outOfService ? "Yes" : MUTED),
        size: 164,
        minSize: 150,
      },
      {
        id: "points",
        header: "Points",
        cell: ({ row }) =>
          row.original.points == null ? (
            MUTED
          ) : (
            <span className="tabular-nums">{row.original.points}</span>
          ),
        size: 100,
        minSize: 80,
      },
      {
        id: "repair",
        header: "Repair",
        cell: ({ row }) => (
          <RepairCell
            row={row.original}
            canRepair={
              canUpdate &&
              Boolean(closeOut) &&
              row.original.repairRow !== null &&
              canRecordRepair(closeOut!, row.original.repairRow)
            }
            onRepair={(repairRow) => setRepair({ open: true, row: repairRow })}
            workOrderHref={workOrderPageHref}
          />
        ),
        size: 220,
        minSize: 200,
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const ticket = ticketsByViolation.get(row.original.uuid) ?? null;
          // "Create ticket" waits for the tickets read, so it never offers a second one.
          const canCreateTicket = canManageTickets && !ticket && tickets.isSuccess;
          const hasTicketItem = Boolean(ticket) || canCreateTicket;
          return canUpdate || canDelete || row.original.repairRow || hasTicketItem ? (
            <div className="flex justify-end">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7 text-label-secondary"
                    disabled={deleteMutation.isPending}
                    aria-label={`Actions for ${row.original.code}`}
                  >
                    <IconDotsHorizontal className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  {row.original.repairRow ? (
                    <DropdownMenuItem
                      onSelect={() => setDetails({ open: true, row: row.original.repairRow })}
                    >
                      <IconTool01 className="mr-2 size-3.5" /> Repair details
                    </DropdownMenuItem>
                  ) : null}
                  {ticket ? (
                    <DropdownMenuItem onSelect={() => router.push(ticketPageHref(ticket.uuid))}>
                      <IconFile06 className="mr-2 size-3.5" /> Ticket {ticket.number}
                    </DropdownMenuItem>
                  ) : canCreateTicket ? (
                    <DropdownMenuItem onSelect={() => setTicketFor(row.original.violation)}>
                      <IconFile06 className="mr-2 size-3.5" /> Create ticket
                    </DropdownMenuItem>
                  ) : null}
                  {(row.original.repairRow || hasTicketItem) && (canUpdate || canDelete) ? (
                    <DropdownMenuSeparator />
                  ) : null}
                  {canUpdate ? (
                    <DropdownMenuItem
                      onSelect={() =>
                        setForm({ open: true, mode: "edit", row: row.original.violation })
                      }
                    >
                      <IconEdit02 className="mr-2 size-3.5" /> Edit
                    </DropdownMenuItem>
                  ) : null}
                  {canDelete ? (
                    <>
                      {canUpdate ? <DropdownMenuSeparator /> : null}
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onSelect={() => setDeleteTarget(row.original.violation)}
                      >
                        <IconTrash01 className="mr-2 size-3.5" /> Delete
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : null;
        },
        size: 56,
        minSize: 56,
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [
      canUpdate,
      canDelete,
      canManageTickets,
      closeOut,
      deleteMutation.isPending,
      workOrderPageHref,
      ticketsByViolation,
      tickets.isSuccess,
      router,
    ],
  );

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid);
      showSuccessToast("Violation deleted.");
      setDeleteTarget(null);
    } catch (error) {
      logger.captureException(error, { source: "inspection/violations/delete" });
      showApiErrorToast(error, "Couldn't delete the violation.");
    }
  };

  return (
    <div className="flex flex-col">
      <div className="flex items-start justify-between gap-3 rounded-t-2xl border border-b-0 border-line p-3">
        <div className="flex min-w-0 flex-col">
          <h2 className="text-lg/6 font-semibold text-label">{head.title}</h2>
          {head.sub ? (
            <TruncatedText className="text-sm/5 font-medium text-label">{head.sub}</TruncatedText>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {head.chip ? <SafetyToneChip label={head.chip.label} tone={head.chip.tone} /> : null}
          {canUpdate ? (
            <Button
              variant="outline"
              size="icon"
              className="size-6 rounded-lg border-line text-primary shadow-none"
              aria-label="Add violation"
              title="Add violation"
              onClick={() => setForm({ open: true, mode: "create", row: null })}
            >
              <IconPlus className="size-4" aria-hidden />
            </Button>
          ) : null}
        </div>
      </div>
      <DataGridTable
        tableId={`inspection-violations-${inspection.uuid}`}
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        getRowClassName={(row) => (row.repair === "needs_repair" ? "bg-accent-red/10" : undefined)}
        isLoading={isLoading}
        renderToolbar={() => null}
        compactLayout
        autoHeight
        virtualized={false}
        estimatedRowHeight={44}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
        frameClassName="rounded-t-none"
        emptyState="No violations on this inspection."
      />

      <ViolationFormDialog
        open={form.open}
        onOpenChange={(open) => setForm((prev) => ({ ...prev, open }))}
        mode={form.mode}
        inspectionUuid={inspection.uuid}
        violation={form.row}
      />
      {ticketFor ? (
        <ViolationTicketDialog violation={ticketFor} onClose={() => setTicketFor(null)} />
      ) : null}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Are you sure you want to delete this violation?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void confirmDelete()}
      />
      {closeOut ? (
        <FormModal
          open={details.open}
          onOpenChange={(open) => setDetails((state) => ({ ...state, open }))}
          title={details.row ? `Repair · ${details.row.code}` : "Repair"}
        >
          {details.row ? (
            <ul className="rounded-2xl border border-line">
              <CloseOutViolationRow
                closeOut={closeOut}
                violation={details.row}
                canUpdate={canUpdate}
                openingFileUuid={openingUuid}
                onRecordRepair={() => {
                  setDetails((state) => ({ ...state, open: false }));
                  setRepair({ open: true, row: details.row });
                }}
                onOpenFile={(uuid, name) => void openFile(uuid, name)}
              />
            </ul>
          ) : null}
        </FormModal>
      ) : null}
      {closeOut ? (
        <CloseOutRepairDialog
          closeOut={closeOut}
          violation={repair.row}
          open={repair.open}
          onOpenChange={(open) => setRepair((state) => ({ ...state, open }))}
        />
      ) : null}
    </div>
  );
}

/**
 * The Repair column: Resolved ✓ (who and when on hover); a red "Record
 * repair" button while a vehicle defect waits (a red "Not repaired" chip for
 * those who can't record it) with → to its open work order; a quiet line for
 * a driver violation or one taken off the record.
 */
function RepairCell({
  row,
  canRepair,
  onRepair,
  workOrderHref,
}: {
  row: ViolationRow;
  canRepair: boolean;
  onRepair: (repairRow: ViolationRepairRead) => void;
  /** The scoped work-order page URL (`useEntityDetailUrlOpeners`). */
  workOrderHref: (uuid: string) => string;
}) {
  if (row.repair === "resolved") {
    const chip = <SafetyToneChip label="Resolved" tone="success" icon={IconCheck} />;
    return row.repairNote ? (
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} className="inline-flex rounded-lg">
            {chip}
          </span>
        </TooltipTrigger>
        <TooltipContent>{row.repairNote}</TooltipContent>
      </Tooltip>
    ) : (
      chip
    );
  }
  if (row.repair !== "needs_repair")
    return (
      <TruncatedText className="text-label-tertiary">
        {row.repair === "removed" ? (row.repairNote ?? "Removed") : "No repair needed"}
      </TruncatedText>
    );

  return (
    <div className="flex w-full items-center justify-between gap-2">
      {canRepair && row.repairRow ? (
        <button
          type="button"
          onClick={() => onRepair(row.repairRow!)}
          className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-accent-red px-2 text-xs/5 font-medium text-white outline-none hover:bg-accent-red/90 focus-visible:ring-2 focus-visible:ring-accent-red/40"
        >
          Record repair
          <IconTool01 className="size-4" aria-hidden />
        </button>
      ) : (
        <SafetyToneChip label="Not repaired" tone="danger" />
      )}
      {row.workOrder ? (
        <HoverPrefetchLink
          href={workOrderHref(row.workOrder.uuid)}
          aria-label={`Open work order ${row.workOrder.work_order_number ?? ""}`.trim()}
          title={row.workOrder.work_order_number ?? "Open the work order"}
          className="inline-flex h-6 shrink-0 items-center rounded-lg border border-line bg-surface px-2 text-accent-red hover:bg-surface-secondary"
        >
          <IconArrowNarrowRight className="size-4" aria-hidden />
        </HoverPrefetchLink>
      ) : null}
    </div>
  );
}
