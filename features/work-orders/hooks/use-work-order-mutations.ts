import axios, { type AxiosResponseHeaders } from "axios";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import {
  workOrdersApproveExistingWorkOrder,
  workOrdersCreateNewWorkOrder,
  workOrdersCreateWorkOrderAuto,
  workOrdersDeleteExistingWorkOrder,
  workOrdersUpdateExistingWorkOrder,
} from "@/shared/api/generated/work-orders/work-orders";
import { maintenanceAnalyticsKeys, serviceHistoryKeys } from "@/shared/api/vehicle-service-keys";
import { workOrdersKeys } from "../api/query-keys";
import type { BodyWorkOrdersCreateWorkOrderAuto } from "@/shared/api/generated/models";
import type { WorkOrderCreate, WorkOrderRead, WorkOrderUpdate } from "../model/types";

/** WorkOrderUpdate FK key → the hydrated summary key it controls on WorkOrderRead. */
const FK_SUMMARY: Record<string, string> = {
  truck_uuid: "truck",
  trailer_uuid: "trailer",
  driver_uuid: "driver",
  secondary_driver_uuid: "secondary_driver",
  assignee_uuid: "assignee",
  vendor_uuid: "vendor",
  procedure_uuid: "procedure",
  bill_uuid: "bill",
};

/** Merge an update into a cached WorkOrderRead for an optimistic UI. */
function applyOptimistic(prev: WorkOrderRead, data: WorkOrderUpdate): WorkOrderRead {
  const next = { ...prev } as Record<string, unknown>;
  const prevRecord = prev as unknown as Record<string, unknown>;
  for (const [key, value] of Object.entries(data)) {
    const summaryKey = FK_SUMMARY[key];
    if (summaryKey) {
      // Keep the picker's `value` in sync (label resolves on its own); null clears it.
      next[summaryKey] = value
        ? { ...((prevRecord[summaryKey] as object) ?? {}), uuid: value }
        : null;
    } else {
      next[key] = value;
    }
  }
  return next as unknown as WorkOrderRead;
}

/**
 * Work orders feed two derived read models — the Daily miles chart markers
 * and the Service & repair history rail — so every WO write refreshes them
 * alongside the WO caches (status flips add/remove `done_at` markers;
 * coordinates/check-in edits move rail pins).
 */
function invalidateServiceViews(
  queryClient: ReturnType<typeof useQueryClient>,
  scopeKey: ScopeKey,
) {
  queryClient.invalidateQueries({ queryKey: maintenanceAnalyticsKeys.all(scopeKey) });
  queryClient.invalidateQueries({ queryKey: serviceHistoryKeys.all(scopeKey) });
}

export function useCreateWorkOrderMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: WorkOrderCreate) => workOrdersCreateNewWorkOrder(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workOrdersKeys.all(scopeKey) });
      invalidateServiceViews(queryClient, scopeKey);
    },
  });
}

const PRINTED_TOTAL_HEADER = "x-invoice-printed-total";

/**
 * Create a work order from an uploaded shop invoice — the backend extracts the
 * numbers, the shop's location, the service date, the odometer and the whole
 * line-item grid, and files the documents against the record.
 *
 * Totals are computed from those lines, never copied off the page, so they can
 * disagree with the printed one; the response header `X-Invoice-Printed-Total`
 * carries what the page said and comes back as `printedTotal` (`null` when the
 * invoice prints none). The generated client resolves to the body alone, so the
 * header is picked up in a response transform appended to axios's own — the
 * one place a per-call config still sees the headers. The API exposes the
 * header by name: `Access-Control-Expose-Headers: *` is ignored on the
 * credentialed requests this client sends.
 */
export function useCreateWorkOrderAutoMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: async (body: BodyWorkOrdersCreateWorkOrderAuto) => {
      let printedTotal: string | null = null;
      const workOrder = await workOrdersCreateWorkOrderAuto(body, {
        transformResponse: [
          ...[axios.defaults.transformResponse ?? []].flat(),
          (data: unknown, headers: AxiosResponseHeaders) => {
            const value = headers.get(PRINTED_TOTAL_HEADER);
            printedTotal = typeof value === "string" && value.trim() ? value.trim() : null;
            return data;
          },
        ],
      });
      return { workOrder, printedTotal };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workOrdersKeys.all(scopeKey) });
      invalidateServiceViews(queryClient, scopeKey);
    },
  });
}

export function useUpdateWorkOrderMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: WorkOrderUpdate }) =>
      workOrdersUpdateExistingWorkOrder(uuid, data),
    // Optimistic: reflect the change in the detail cache immediately, roll back on error.
    onMutate: async ({ uuid, data }) => {
      const key = workOrdersKeys.detail(scopeKey, uuid);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<WorkOrderRead>(key);
      if (previous) {
        queryClient.setQueryData<WorkOrderRead>(key, applyOptimistic(previous, data));
      }
      return { key, previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(context.key, context.previous);
      }
    },
    onSettled: (_result, _error, variables) => {
      queryClient.invalidateQueries({ queryKey: workOrdersKeys.all(scopeKey) });
      queryClient.invalidateQueries({ queryKey: workOrdersKeys.detail(scopeKey, variables.uuid) });
      invalidateServiceViews(queryClient, scopeKey);
    },
  });
}

export function useDeleteWorkOrderMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuid: string) => workOrdersDeleteExistingWorkOrder(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workOrdersKeys.all(scopeKey) });
      invalidateServiceViews(queryClient, scopeKey);
    },
  });
}

export function useApproveWorkOrderMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuid: string) => workOrdersApproveExistingWorkOrder(uuid),
    onSuccess: (_result, uuid) => {
      queryClient.invalidateQueries({ queryKey: workOrdersKeys.all(scopeKey) });
      queryClient.invalidateQueries({ queryKey: workOrdersKeys.detail(scopeKey, uuid) });
      invalidateServiceViews(queryClient, scopeKey);
    },
  });
}
