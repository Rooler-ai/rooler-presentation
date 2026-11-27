"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { FeatureGate } from "@/shared/feature-access";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import { assignDriverFormSchema, type AssignDriverFormValues } from "@/shared/schemas";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { ConfirmDialog, EntitySelect, useScopedRouter } from "@/shared/ui";
import { IconDotsVertical } from "@/shared/ui/icons";

import { usePathname, useSearchParams } from "next/navigation";

import { buildFromParam } from "@/shared/lib";

import {
  useAdvanceTripStatusMutation,
  useAssignDriverMutation,
  useChangeLoadStatusMutation,
  useCloneLoadMutation,
  useHoldLoadMutation,
  useReopenLoadMutation,
  type AdvanceTripStatus,
} from "../../hooks";
import type { Load } from "../../model/types";
import { MarkLoadTonuDialog } from "./mark-load-tonu-dialog";
import { HoldLoadDialog } from "./hold-load-dialog";
import { LoadSyncDialog } from "./load-sync-dialog";
import { SplitTripDialog } from "./split-trip-dialog";
import { DispatchTripDialog } from "./dispatch-trip-dialog";

/** The single forward step offered for each effective status. */
type NextAction =
  | { kind: "assign"; label: string }
  | { kind: "trip"; label: string; target: AdvanceTripStatus; confirmLabel: string }
  | { kind: "complete"; label: string; confirmLabel: string };

function nextActionFor(effectiveStatus: string): NextAction | null {
  switch (effectiveStatus) {
    case "created":
      return { kind: "assign", label: "Assign driver" };
    case "assigned":
      return {
        kind: "trip",
        label: "Mark as Dispatched",
        target: "dispatched",
        confirmLabel: "dispatched",
      };
    case "dispatched":
      return { kind: "trip", label: "Mark as Enroute", target: "enroute", confirmLabel: "enroute" };
    case "enroute":
      return { kind: "complete", label: "Mark as Complete", confirmLabel: "completed" };
    default:
      return null; // completed / cancelled — terminal
  }
}

/**
 * Header status flow: one forward button walking created → assigned →
 * dispatched → enroute → completed (every press confirms; "Assign driver"
 * opens the driver picker), plus an overflow ⋮ menu holding "Mark as
 * cancelled" behind its own confirm.
 *
 * `is_locked` says the load is frozen but not by which lock, and the two have
 * different reach — an invoice freezes the load and its stops, a settlement
 * additionally freezes the trip. Only `change-status` is refused under both, so
 * only Mark as Complete and Mark as cancelled go away here.
 *
 * Everything else stays: assign, dispatch and advance are trip writes an
 * invoice leaves open, "Routing" is the remaining path to trip miles on an
 * invoiced load, splitting is a real handover that outlives an invoice,
 * and cloning is never refused at all. Where a settlement lock does refuse one,
 * the 409 names it — an enabled button was never a promise the write succeeds.
 *
 * "Retract" is the one entry offered on a terminal load: the step backwards out
 * of `completed`, for a last stop marked done too early.
 */
export function LoadStatusActions({ load, locked = false }: { load: Load; locked?: boolean }) {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const assignMutation = useAssignDriverMutation();
  const advanceMutation = useAdvanceTripStatusMutation();
  const loadStatusMutation = useChangeLoadStatusMutation();
  const cloneMutation = useCloneLoadMutation();
  const holdMutation = useHoldLoadMutation();
  const reopenMutation = useReopenLoadMutation();

  const [assignOpen, setAssignOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<NextAction | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [splitOpen, setSplitOpen] = useState(false);
  const [resendOpen, setResendOpen] = useState(false);
  const [holdOpen, setHoldOpen] = useState(false);
  const [releaseHoldOpen, setReleaseHoldOpen] = useState(false);
  const [retractOpen, setRetractOpen] = useState(false);
  const [tonuOpen, setTonuOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);

  const canCreateTrip = useCan(PERMISSIONS.TRIP_CREATE);
  const canUpdateTrip = useCan(PERMISSIONS.TRIP_UPDATE);
  const canUpdateLoad = useCan(PERMISSIONS.LOAD_UPDATE);

  const action = nextActionFor(load.effective_status);
  const isTerminal = action === null;
  /* `effective_status` is the canonical display status (it folds in the trip's
     own). `cancelled` is terminal too, and only `completed` can be reopened. */
  const isCompleted = load.effective_status === "completed";
  /* The forward step is a different write per stage: assigning creates or
     rewrites the trip, dispatched/enroute advance it, completing is a load
     status change. */
  const canRunAction =
    action?.kind === "assign"
      ? canCreateTrip || canUpdateTrip
      : action?.kind === "trip"
        ? canUpdateTrip
        : canUpdateLoad;
  /* Backend rule: the trip must be active (dispatched/enroute) and the load
     not terminal. */
  const canSplitTrip =
    !isTerminal && load.trip !== null && ["dispatched", "enroute"].includes(load.trip.trip_status);
  /* TONU is for a broker who cancelled AFTER the truck went out, so the backend
     wants a dispatched trip and 400s on a completed, cancelled or invoiced
     load. A frozen load (`locked`) is not offered it either: the fee rewrites
     the rate, which is exactly what a settled settlement snapshotted. */
  const canMarkTonu = canSplitTrip && canUpdateLoad;
  const isPending =
    assignMutation.isPending || advanceMutation.isPending || loadStatusMutation.isPending;

  const assignForm = useForm<AssignDriverFormValues>({
    resolver: zodResolver(assignDriverFormSchema),
    defaultValues: { driver_uuid: "" },
  });

  const openAssign = () => {
    assignForm.reset({ driver_uuid: "" });
    setAssignOpen(true);
  };

  const submitAssign = assignForm.handleSubmit((values) => {
    assignMutation.mutate(
      { load, driverUuid: values.driver_uuid },
      { onSuccess: () => setAssignOpen(false) },
    );
  });

  const runConfirmedAction = () => {
    if (!confirmAction) return;
    const close = { onSettled: () => setConfirmAction(null) };
    if (confirmAction.kind === "trip") {
      if (!load.trip) {
        setConfirmAction(null);
        return;
      }
      advanceMutation.mutate(
        { loadId: load.uuid, tripUuid: load.trip.uuid, status: confirmAction.target },
        close,
      );
    } else if (confirmAction.kind === "complete") {
      loadStatusMutation.mutate({ loadId: load.uuid, status: "completed" }, close);
    }
  };

  const confirmCancel = () => {
    loadStatusMutation.mutate(
      { loadId: load.uuid, status: "cancelled" },
      { onSettled: () => setCancelOpen(false) },
    );
  };

  const confirmRetract = () => {
    reopenMutation.mutate(load.uuid, { onSettled: () => setRetractOpen(false) });
  };

  const releaseHold = () => {
    holdMutation.mutate(
      { loadId: load.uuid, onHold: false },
      { onSettled: () => setReleaseHoldOpen(false) },
    );
  };

  /* Opens on the load's current trip — the page has its own trip picker — and
     brings the back arrow here, with this page's tab intact AND its own
     `from`, so the load's back arrow still returns to the board it was opened
     from. Routing never links onward, so the chain stops there. */
  const openRouting = () => {
    if (!load.trip) return;
    const params = new URLSearchParams({ trip: load.trip.uuid });
    const from = buildFromParam(pathname, searchParams, { keepOriginFrom: true });
    if (from) params.set("from", from);
    router.push(`/loads/${load.uuid}/routing?${params.toString()}`);
  };

  const handleClone = () => {
    cloneMutation.mutate(
      { loadId: load.uuid },
      {
        onSuccess: (created) => {
          router.push(`/loads/${created.uuid}`);
        },
      },
    );
  };

  return (
    <>
      {/* "Mark as Complete" is a `change-status` — refused under either lock.
          Assign / Dispatched / Enroute are trip writes an invoice leaves open. */}
      {action && canRunAction && !(locked && action.kind === "complete") ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => (action.kind === "assign" ? openAssign() : setConfirmAction(action))}
          className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-sm font-medium text-primary hover:bg-surface-secondary disabled:opacity-50"
        >
          {isPending ? <Spinner className="h-4 w-4" /> : null}
          {action.label}
        </button>
      ) : null}

      {/* Overflow ⋮ — clone + cancellation live here, never on the forward button. */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="More actions"
            disabled={cloneMutation.isPending}
            className="flex size-9 items-center justify-center rounded-[10px] border border-line bg-surface text-label hover:bg-surface-secondary disabled:opacity-50"
          >
            <IconDotsVertical className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {/* Route preview / save — its own page now (docs/tasks/load-routing.md),
              only when the load has a trip. A trip write, so an invoice lock
              leaves it working; it is also the one path left to correct trip
              miles while the load is invoiced. */}
          {load.trip ? (
            <Can permission={PERMISSIONS.TRIP_UPDATE}>
              <DropdownMenuItem onClick={openRouting}>Routing</DropdownMenuItem>
            </Can>
          ) : null}
          {/* A second send of a trip that is already out — the push was missed,
              the Telegram chat was the wrong one, the stops moved since. Only
              offered once it IS dispatched; the first send is the Trip Details
              button, and here the "Dispatched" marker stays a plain state. */}
          {load.trip?.dispatched ? (
            <Can permission={PERMISSIONS.TRIP_DISPATCH}>
              <DropdownMenuItem onClick={() => setResendOpen(true)}>
                Send to driver again
              </DropdownMenuItem>
            </Can>
          ) : null}
          {/* Handover: close the active trip, continue the load on a new one.
              Left available on a frozen load — a handover is a real operational
              need that outlives an invoice, and the split's own 409 (it creates
              stops) explains itself if the backend does refuse it. */}
          {canSplitTrip ? (
            <Can permission={PERMISSIONS.TRIP_CREATE}>
              <DropdownMenuItem onClick={() => setSplitOpen(true)}>Split trip</DropdownMenuItem>
            </Can>
          ) : null}
          <Can permission={PERMISSIONS.LOAD_CREATE}>
            <DropdownMenuItem onClick={handleClone} disabled={cloneMutation.isPending}>
              Clone load
            </DropdownMenuItem>
          </Can>
          {/* Push the load to an external TMS. Creates it there, never edits
              ours, so a frozen or terminal load can still be sent. Only for a
              company that has the integration (ADR 0005): without it the
              backend answers an empty provider list / 404, so the entry would
              be dead. Datatruck is the one TMS today; a second one gets its
              own key and an any-of here. */}
          <FeatureGate feature="integration-datatruck">
            <Can permission={PERMISSIONS.LOAD_UPDATE}>
              <DropdownMenuItem onClick={() => setSyncOpen(true)}>Sync</DropdownMenuItem>
            </Can>
          </FeatureGate>
          {/* Park / un-park. Not a status change — a held load keeps whatever
              status it had, so this stays offered right up to completion and
              only disappears once the load is terminal. `should_lock` is asked
              for inside the dialog; lifting the hold clears it server-side. */}
          <Can permission={PERMISSIONS.LOAD_UPDATE}>
            {!isTerminal ? (
              load.on_hold ? (
                <DropdownMenuItem
                  onClick={() => setReleaseHoldOpen(true)}
                  disabled={holdMutation.isPending}
                >
                  Remove hold
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => setHoldOpen(true)}>
                  Mark as holding
                </DropdownMenuItem>
              )
            ) : null}
            {!isTerminal && !locked ? (
              <DropdownMenuItem variant="destructive" onClick={() => setCancelOpen(true)}>
                Mark as cancelled
              </DropdownMenuItem>
            ) : null}
            {/* The step backwards: `POST /reopen` puts the last stop back to
                `enroute` and the load to `in_progress`. Only a completed load
                has one to give back (the endpoint 400s otherwise), and the
                money is the one thing that stops it — an AR batch, an invoice
                or a settled settlement, which is exactly what `is_locked`
                reports, so a frozen load is not offered it. The other refusal,
                a crew member already out on another load, is knowable only
                server-side and arrives as the 409's own sentence. */}
            {canMarkTonu && !locked ? (
              <DropdownMenuItem onClick={() => setTonuOpen(true)}>Mark as TONU</DropdownMenuItem>
            ) : null}
            {isCompleted && !locked ? (
              <DropdownMenuItem
                onClick={() => setRetractOpen(true)}
                disabled={reopenMutation.isPending}
              >
                Retract
              </DropdownMenuItem>
            ) : null}
          </Can>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Assign driver (created → assigned). */}
      <Dialog
        open={assignOpen}
        onOpenChange={(open) => !assignMutation.isPending && setAssignOpen(open)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Assign driver</DialogTitle>
          </DialogHeader>
          <Form {...assignForm}>
            <form onSubmit={(e) => void submitAssign(e)} className="flex flex-col gap-4">
              <FormField
                control={assignForm.control}
                name="driver_uuid"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Driver</FormLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="driver"
                        params={{ requireActiveContract: true }}
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        disabled={assignMutation.isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAssignOpen(false)}
                  disabled={assignMutation.isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={assignMutation.isPending}>
                  {assignMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : null}
                  Assign
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Confirm for every forward transition. */}
      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        contentClassName="sm:max-w-sm"
        title={
          confirmAction && confirmAction.kind !== "assign"
            ? `Mark load as ${confirmAction.confirmLabel}?`
            : ""
        }
        description="The status changes for everyone working with this load."
        confirmLabel="Confirm"
        variant="default"
        isPending={isPending}
        onConfirm={runConfirmedAction}
      />

      {/* Cancel keeps its own, more explicit confirm. */}
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={(open) => !open && setCancelOpen(false)}
        contentClassName="sm:max-w-sm"
        title="Mark load as cancelled?"
        description="The load leaves the active flow. This can only be undone by the admin."
        cancelLabel="Keep load"
        confirmLabel="Mark as cancelled"
        isPending={loadStatusMutation.isPending}
        onConfirm={confirmCancel}
      />

      <MarkLoadTonuDialog load={load} open={tonuOpen} onOpenChange={setTonuOpen} />

      {/* Retract spells out what comes undone — it is not just a status flip. */}
      <ConfirmDialog
        open={retractOpen}
        onOpenChange={(open) => !open && setRetractOpen(false)}
        contentClassName="sm:max-w-sm"
        title="Retract this load?"
        description="The last stop goes back to enroute with its arrival cleared, the load returns to in progress, the crew is pinned back to it, and the invoice line raised at completion is retired."
        cancelLabel="Keep completed"
        confirmLabel="Retract"
        isPending={reopenMutation.isPending}
        onConfirm={confirmRetract}
      />

      <HoldLoadDialog loadUuid={load.uuid} open={holdOpen} onOpenChange={setHoldOpen} />

      <LoadSyncDialog loadUuid={load.uuid} open={syncOpen} onOpenChange={setSyncOpen} />

      <ConfirmDialog
        open={releaseHoldOpen}
        onOpenChange={(open) => !open && setReleaseHoldOpen(false)}
        contentClassName="sm:max-w-sm"
        title="Remove the hold?"
        description="The load goes back to normal. Its hold reason is cleared, and any lock the hold put on it is released."
        cancelLabel="Keep on hold"
        confirmLabel="Remove hold"
        variant="default"
        isPending={holdMutation.isPending}
        onConfirm={releaseHold}
      />

      {/* Same dialog the first send uses; it reads `dispatched` off the trip
          and switches itself to the "Send trip again" copy. */}
      {load.trip ? (
        <DispatchTripDialog
          load={load}
          trip={load.trip}
          open={resendOpen}
          onOpenChange={setResendOpen}
        />
      ) : null}

      {/* Two-step handover wizard. Mounted whenever a trip exists so the
          post-split refetch can't unmount it before its close callback runs. */}
      {load.trip ? (
        <SplitTripDialog load={load} open={splitOpen} onOpenChange={setSplitOpen} />
      ) : null}
    </>
  );
}
