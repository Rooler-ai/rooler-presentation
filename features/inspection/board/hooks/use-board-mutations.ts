import { useMutation, useQueryClient } from "@tanstack/react-query";

import { downloadSafetyBlob, safetyKeys } from "@/entities/safety";
import {
  inspectionsConfirmInspection,
  inspectionsMarkInspectionOurs,
  inspectionsResolveInspectionMatch,
} from "@/shared/api/generated/inspections/inspections";
import { reportsGetDotInspectionsReportEndpoint } from "@/shared/api/generated/reports/reports";
import { safetyDisputesOpenNotOursDispute } from "@/shared/api/generated/safety-disputes/safety-disputes";
import { showApiErrorToast } from "@/shared/ui";

import { inspectionsKeys } from "../../api/query-keys";
import type { InspectionsListParams } from "../lib/list-params";
import { useScopeKey } from "@/shared/tenancy";

/**
 * After a board write: the inspections area (list, attention, summary cards,
 * forecast, details), the tab badges, and the legacy `inspections` keys the
 * detail page and the truck / driver tabs read.
 */
const useInvalidateBoard = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (extra: ReadonlyArray<readonly unknown[]> = []) => {
    for (const queryKey of [
      safetyKeys.area(scopeKey, "inspections"),
      safetyKeys.summary(scopeKey),
      inspectionsKeys.all(scopeKey),
      ...extra,
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
};

/** "Add it and open a work order" — `POST …/confirm` with the defaults (open WOs, ask the driver). */
export const useConfirmInspectionMutation = () => {
  const invalidate = useInvalidateBoard();
  return useMutation({
    mutationKey: ["safety", "inspections", "confirm"],
    mutationFn: (inspectionUuid: string) =>
      inspectionsConfirmInspection(inspectionUuid, {
        open_work_orders: true,
        ask_driver_for_report: true,
      }),
    onError: (error) => showApiErrorToast(error, "Couldn't add the inspection"),
    onSettled: () => invalidate(),
  });
};

/** A candidate button on a `driver_unknown` card — `POST /inspection-matches/{uuid}/resolve`. */
export const useResolveMatchMutation = () => {
  const invalidate = useInvalidateBoard();
  return useMutation({
    mutationKey: ["safety", "inspections", "resolve-match"],
    mutationFn: ({ matchUuid, driverUuid }: { matchUuid: string; driverUuid: string }) =>
      inspectionsResolveInspectionMatch(matchUuid, { driver_uuid: driverUuid, slot: "first" }),
    onError: (error) => showApiErrorToast(error, "Couldn't link the driver"),
    onSettled: () => invalidate(),
  });
};

/** "Mark as ours" — `POST …/mark-ours` with the reason (3–500 characters). */
export const useMarkInspectionOursMutation = () => {
  const invalidate = useInvalidateBoard();
  return useMutation({
    mutationKey: ["safety", "inspections", "mark-ours"],
    mutationFn: ({ inspectionUuid, reason }: { inspectionUuid: string; reason: string }) =>
      inspectionsMarkInspectionOurs(inspectionUuid, { reason }),
    onError: (error) => showApiErrorToast(error, "Couldn't mark the inspection as ours"),
    onSettled: () => invalidate(),
  });
};

/**
 * "Open the DataQs draft" — `POST …/not-ours-dispute`: opens the inspection's
 * wrong-carrier dispute (201) or returns the one already open (200).
 */
export const useOpenNotOursDisputeMutation = () => {
  const invalidate = useInvalidateBoard();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["safety", "inspections", "not-ours-dispute"],
    mutationFn: (inspectionUuid: string) => safetyDisputesOpenNotOursDispute(inspectionUuid),
    onError: (error) => showApiErrorToast(error, "Couldn't open the DataQs draft"),
    onSettled: () => invalidate([safetyKeys.area(scopeKey, "disputes")]),
  });
};

/** "Download CSV" — `GET /reports/dot-inspections?format=csv` with the list's filters. */
export const useDownloadInspectionsCsvMutation = () =>
  useMutation({
    mutationKey: ["safety", "inspections", "csv"],
    mutationFn: (params: InspectionsListParams) =>
      downloadSafetyBlob(
        (options) => reportsGetDotInspectionsReportEndpoint({ ...params, format: "csv" }, options),
        "inspections.csv",
      ),
    onError: (error) => showApiErrorToast(error, "Couldn't download the CSV"),
  });
