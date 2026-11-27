import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { documentSlotsKeys } from "@/entities/document-slots";
import { safetyKeys } from "@/entities/safety";
import type {
  CertifyRepairsCreate,
  CloseOutRead,
  RepairCreate,
  RepairProofUpload,
  ReturnPolicyUpsert,
  ReturnToStateCreate,
} from "@/shared/api/generated/models";
import { companiesGetCompany } from "@/shared/api/generated/companies/companies";
import { fileManagementUploadFile } from "@/shared/api/generated/file-management/file-management";
import {
  inspectionsCertifyInspectionRepairs,
  inspectionsGetInspectionCloseout,
  inspectionsListRepairSigners,
  inspectionsListReportReturnPolicies,
  inspectionsRepairInspectionViolation,
  inspectionsRepairWorkOrderCandidates,
  inspectionsReturnInspectionToState,
  inspectionsSaveReportReturnPolicy,
} from "@/shared/api/generated/inspections/inspections";
import { trucksTruckInspectionSummary } from "@/shared/api/generated/trucks/trucks";

import { invalidateSafetyInspections } from "../api/invalidate-safety-board";
import { inspectionsKeys } from "../api/query-keys";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";

/**
 * §36 close-out (`docs/guides/fleet/02-truck-inspections-repairs.md`): record a
 * repair (with proof) for each vehicle violation, sign within 15 days, send the
 * signed report to the state when it asks. Every write answers the fresh
 * close-out, written straight into the cache. Errors are the caller's to show
 * with `showApiErrorToast` — the backend's `detail` is written for people.
 */

/** The close-out of one inspection. `state: null` = no vehicle violations, nothing to close out. */
export function useInspectionCloseOutQuery(inspectionUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: inspectionsKeys.closeOut(scopeKey, inspectionUuid ?? ""),
    queryFn: () => inspectionsGetInspectionCloseout(inspectionUuid!),
    enabled: Boolean(scopeKey && inspectionUuid),
  });
}

/**
 * The work orders that could be a violation's repair — the unit's open ones
 * and those completed since the inspection, newest first, at most 50; the one
 * Rooler opened for the violation (or whose tasks name the violated part) has
 * `suggested` and a `reason`.
 */
export function useRepairWorkOrdersQuery(
  inspectionUuid: string,
  violationUuid: string | null,
  enabled = true,
) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: inspectionsKeys.repairWorkOrders(scopeKey, inspectionUuid, violationUuid ?? ""),
    queryFn: () => inspectionsRepairWorkOrderCandidates(inspectionUuid, violationUuid!),
    enabled: Boolean(scopeKey && violationUuid) && enabled,
  });
}

/** Who may sign repairs — the "Signed by" picker; `last_title` prefills Title. */
export function useRepairSignersQuery(enabled = true) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: inspectionsKeys.repairSigners(scopeKey),
    queryFn: () => inspectionsListRepairSigners(),
    enabled: Boolean(scopeKey) && enabled,
  });
}

/** The company's per-state answers; a state missing from the list hasn't been answered yet. */
export function useReturnPoliciesQuery(enabled = true) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: inspectionsKeys.returnPolicies(scopeKey),
    queryFn: () => inspectionsListReportReturnPolicies(),
    enabled: Boolean(scopeKey) && enabled,
  });
}

/** A truck's inspection summary (`inspection:read`): cards, open OOS, open close-outs, the tab badge. */
export function useTruckInspectionSummaryQuery(truckUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: inspectionsKeys.truckSummary(scopeKey, truckUuid ?? ""),
    queryFn: () => trucksTruckInspectionSummary(truckUuid!),
    enabled: Boolean(scopeKey && truckUuid),
  });
}

/**
 * The company's IANA time zone (`CompanyRead.timezone`, `GET /core/companies/{uuid}`)
 * — the backend checks a repair's `repaired_on <= today` on that clock. The
 * key mirrors `organizationKeys.company(scopeKey, companyUuid)` so the
 * organization slice and this share one cache entry (FSD forbids importing its
 * factory). `null` while loading, on error or when the company has none — the
 * caller falls back conservatively (`companyToday`).
 */
export function useCompanyTimeZone(): string | null {
  // The one selected company (or the organization's only one): under several
  // companies there is no one clock, so `null` and the conservative fallback.
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();
  const { data } = useQuery({
    queryKey: ["organization", scopeKey ?? "none", "company", companyUuid ?? "none"],
    queryFn: () => companiesGetCompany(companyUuid!),
    enabled: Boolean(companyUuid),
    staleTime: 5 * 60 * 1000,
  });
  return data?.timezone || null;
}

/**
 * After a close-out write: the answer replaces the cached close-out; every
 * inspection list / detail / violations / truck summary refetches, and so do
 * the Safety › Inspections board (its own close-out key included), the tab
 * badges and Safety › Compliance (a repair clears compliance items). The rest
 * lives in other slices — FSD forbids importing their key factories, so they
 * are refreshed by raw `[scope, scopeKey]` prefixes mirroring
 * `createQueryKeys(scope)`: the truck overview (banner, compliance row, work
 * orders), the work orders and issues a repair closes, and — since the proof
 * and the signed report are filed in the truck's documents — the file
 * manager, compliance review and the truck binders (as `use-binders.ts` does);
 * the truck's Documents tab reads `GET /trucks/{uuid}/document-slots`, an
 * entity key, so it refetches through its own factory.
 */
function useApplyCloseOut(inspectionUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const companyKey = scopeKey ?? "none";
  return (closeOut: CloseOutRead) => {
    queryClient.setQueryData(inspectionsKeys.closeOut(scopeKey, inspectionUuid), closeOut);
    void queryClient.invalidateQueries({
      queryKey: inspectionsKeys.all(scopeKey),
      predicate: (query) =>
        // Keep the close-out we just wrote; refetch everything else of the slice.
        query.queryKey[2] !== "close-out",
    });
    invalidateSafetyInspections(queryClient, scopeKey);
    void queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "compliance") });
    void queryClient.invalidateQueries({ queryKey: ["trucks", companyKey, "overview"] });
    // A repair completes the work order and resolves the linked defects.
    void queryClient.invalidateQueries({ queryKey: ["work-orders", companyKey] });
    void queryClient.invalidateQueries({ queryKey: ["fleet-issues", companyKey] });
    // Signing files the signed PDF in the truck's documents.
    void queryClient.invalidateQueries({ queryKey: ["files", companyKey] });
    void queryClient.invalidateQueries({ queryKey: documentSlotsKeys.all(scopeKey) });
    void queryClient.invalidateQueries({ queryKey: ["compliance", companyKey] });
    void queryClient.invalidateQueries({ queryKey: ["trucks", companyKey, "binders"] });
  };
}

/**
 * Upload repair proof (photos / invoice) into the close-out's
 * `repair_proof_upload` folder and answer the new file uuids for the repair's
 * `file_uuids`. `folder_uuid` is null only when the system folders were never
 * set up — the caller disables upload and says so.
 */
export function useUploadRepairProofMutation() {
  return useMutation({
    mutationFn: async ({ target, files }: { target: RepairProofUpload; files: File[] }) => {
      if (!target.folder_uuid) throw new Error("The repair proof folder isn't set up.");
      const answer = await fileManagementUploadFile({
        files,
        owner_type: target.owner_type ?? "inspections",
        owner_uuid: target.owner_uuid,
        folder_uuid: target.folder_uuid,
      });
      return answer.files.map((file) => file.uuid);
    },
  });
}

/**
 * Record a repair for one vehicle violation (`inspection:update`; JSON with the
 * uuids of files already uploaded, or a `work_order_uuid` whose completed day,
 * assignee / vendor, note and attachments fill what's left empty — linking a
 * different WO cancels the one Rooler opened). Completes the linked work order and
 * resolves linked defects; the answer adds `work_order_number`,
 * `work_order_closed` and `driver_defects_closed` for the toast.
 */
export function useRepairViolationMutation(inspectionUuid: string) {
  const apply = useApplyCloseOut(inspectionUuid);
  return useMutation({
    mutationFn: ({ violationUuid, body }: { violationUuid: string; body: RepairCreate }) =>
      inspectionsRepairInspectionViolation(inspectionUuid, violationUuid, body),
    onSuccess: (result) => apply(result as unknown as CloseOutRead),
  });
}

/** Sign the repairs (`inspection:certify_repairs` for the caller AND the signer). Renders and files the signed report. */
export function useCertifyRepairsMutation(inspectionUuid: string) {
  const apply = useApplyCloseOut(inspectionUuid);
  return useMutation({
    mutationFn: (body: CertifyRepairsCreate) =>
      inspectionsCertifyInspectionRepairs(inspectionUuid, body),
    onSuccess: apply,
  });
}

/** Email the signed report to the state (`inspection:update`; email only). */
export function useReturnToStateMutation(inspectionUuid: string) {
  const apply = useApplyCloseOut(inspectionUuid);
  return useMutation({
    mutationFn: (body: ReturnToStateCreate) =>
      inspectionsReturnInspectionToState(inspectionUuid, body),
    onSuccess: apply,
  });
}

/**
 * Answer "does {state} ask for the signed report back?" (`inspection:update`).
 * Saving re-applies the answer to that state's signed reports not sent yet, so
 * every close-out refetches.
 */
export function useSaveReturnPolicyMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ stateCode, body }: { stateCode: string; body: ReturnPolicyUpsert }) =>
      inspectionsSaveReportReturnPolicy(stateCode, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: inspectionsKeys.all(scopeKey) });
      void queryClient.invalidateQueries({ queryKey: ["trucks", scopeKey ?? "none", "overview"] });
    },
  });
}
