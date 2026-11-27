"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { arrayMove } from "@dnd-kit/sortable";
import { toast } from "sonner";

import { useScopeKey } from "@/shared/tenancy";
import { getApiErrorMessage } from "@/shared/lib";

import { loadsKeys } from "../api/query-keys";
import { createWaypoint, deleteWaypoint } from "../api/waypoints";
import type { Waypoint } from "../model/types";

/**
 * Adding and deleting stops are both refused on a locked load, and the 409
 * names the invoice or settlement holding it. Show that sentence verbatim.
 */
const errorMessage = getApiErrorMessage;

/** Local not-yet-persisted waypoint; the POST fires once a place is picked. */
export interface DraftWaypoint {
  tempId: string;
  type: "pickup" | "dropoff";
}

/**
 * Structural waypoint operations for the load-details edit mode. Delete
 * applies immediately; reorder only stages locally — the page-level Save
 * persists it (as `order` patches) or Cancel discards it. "Add" stages a
 * local draft — the backend rejects place-less waypoints, so the create POST
 * only fires once the user picks a place.
 */
export function useEditWaypoints(loadId: string, waypoints: Waypoint[]) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  /* Staged display order; survives refetches (add/delete) until Save/Cancel. */
  const [localOrder, setLocalOrder] = useState<string[] | null>(null);

  const orderedWaypoints = useMemo(() => {
    if (!localOrder) return waypoints;
    const byUuid = new Map(waypoints.map((w) => [w.uuid, w]));
    const known = localOrder.map((uuid) => byUuid.get(uuid)).filter((w): w is Waypoint => !!w);
    const missing = waypoints.filter((w) => !localOrder.includes(w.uuid));
    return [...known, ...missing];
  }, [waypoints, localOrder]);

  const invalidateDetail = () =>
    queryClient.invalidateQueries({ queryKey: loadsKeys.detail(scopeKey, loadId) });

  const [drafts, setDrafts] = useState<DraftWaypoint[]>([]);

  const createMutation = useMutation({
    mutationFn: ({
      type,
      placeUuid,
    }: {
      tempId: string;
      type: "pickup" | "dropoff";
      placeUuid: string;
    }) =>
      createWaypoint({
        load_uuid: loadId,
        type,
        order: waypoints.length + 1,
        place_uuid: placeUuid,
      }),
    onSuccess: async (_data, { tempId }) => {
      setDrafts((prev) => prev.filter((d) => d.tempId !== tempId));
      await invalidateDetail();
      toast.success("Waypoint added");
    },
    onError: (error) => showErrorToast(errorMessage(error, "Failed to add waypoint")),
  });

  const deleteMutation = useMutation({
    mutationFn: (uuid: string) => deleteWaypoint(uuid),
    onSuccess: async () => {
      await invalidateDetail();
      toast.success("Waypoint deleted");
    },
    onError: (error) => showErrorToast(errorMessage(error, "Failed to delete waypoint")),
  });

  const reorder = (activeUuid: string, overUuid: string) => {
    if (activeUuid === overUuid) return;
    const current = orderedWaypoints.map((w) => w.uuid);
    const oldIndex = current.indexOf(activeUuid);
    const newIndex = current.indexOf(overUuid);
    if (oldIndex === -1 || newIndex === -1) return;
    setLocalOrder(arrayMove(current, oldIndex, newIndex));
  };

  return {
    orderedWaypoints,
    reorder,
    clearOrder: () => setLocalOrder(null),
    drafts,
    addDraft: (type: "pickup" | "dropoff") =>
      setDrafts((prev) => [...prev, { tempId: crypto.randomUUID(), type }]),
    setDraftType: (tempId: string, type: "pickup" | "dropoff") =>
      setDrafts((prev) => prev.map((d) => (d.tempId === tempId ? { ...d, type } : d))),
    removeDraft: (tempId: string) => setDrafts((prev) => prev.filter((d) => d.tempId !== tempId)),
    clearDrafts: () => setDrafts([]),
    createDraft: (tempId: string, placeUuid: string) => {
      const draft = drafts.find((d) => d.tempId === tempId);
      if (draft) createMutation.mutate({ tempId, type: draft.type, placeUuid });
    },
    removeWaypoint: (uuid: string) => deleteMutation.mutate(uuid),
    isMutating: createMutation.isPending || deleteMutation.isPending,
  };
}
