import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import { CLAIM_FILE_REF } from "@/features/claims";
import { formatCrashDay } from "@/features/safety-crashes";
import { claimsListIncidentFiles } from "@/shared/api/generated/claims/claims";
import { crashesListCompanyCrashes } from "@/shared/api/generated/crashes/crashes";
import type { CrashRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";

import { incidentFileLabel } from "./incident-file-label";

const LIMIT = 25;

/** "Crash · Nov 3, 2026 · Dallas, TX · John Doe" — the File picker's line for a crash. */
export const crashFileLabel = (
  crash: Pick<
    CrashRead,
    | "city"
    | "state"
    | "location"
    | "report_number"
    | "police_report_number"
    | "occurred_on"
    | "driver"
  >,
): string => {
  const place = [crash.city, crash.state].filter(Boolean).join(", ") || crash.location;
  return [
    "Crash",
    crash.report_number ?? crash.police_report_number,
    formatCrashDay(crash.occurred_on),
    place,
    crash.driver?.full_name,
  ]
    .filter((part) => part && part !== "—")
    .join(" · ");
};

/** The non-crash files: a crash's file is picked through its crash (which may have no file yet). */
const NON_CRASH_FILES = JSON.stringify({ kind: { $in: ["cargo", "injury", "other"] } });

/**
 * The File picker's options, searched on the server: the claim company's
 * crashes (each joins the crash's incident file, `crash_uuid`), then its
 * cargo, injury and other incident files (`GET /incident-files`, BAC-564 #17;
 * `incident_file_uuid`).
 */
export const useClaimFileOptions = (companyUuid: string | null, search: string) => {
  const scopeKey = useScopeKey();
  // Crashes read under inspection:read, as the Crashes board does.
  const canReadCrashes = useCan(PERMISSIONS.INSPECTION_READ);
  const query = useQuery({
    queryKey: safetyKeys.sub(scopeKey, "crashes", "claim-file-picker", companyUuid, search),
    queryFn: () =>
      crashesListCompanyCrashes(
        { search: search || undefined, limit: LIMIT },
        companyRequestOptions(companyUuid),
      ),
    enabled: Boolean(scopeKey) && Boolean(companyUuid) && canReadCrashes,
    placeholderData: keepPreviousData,
  });

  // Incident files read under claim:read (handoff 35).
  const canReadFiles = useCan(PERMISSIONS.CLAIM_READ);
  const files = useQuery({
    queryKey: safetyKeys.sub(scopeKey, "claims", "incident-file-picker", companyUuid, search),
    queryFn: () =>
      claimsListIncidentFiles(
        { search: search || undefined, filters: NON_CRASH_FILES, limit: LIMIT },
        companyRequestOptions(companyUuid),
      ),
    enabled: Boolean(scopeKey) && Boolean(companyUuid) && canReadFiles,
    placeholderData: keepPreviousData,
  });

  const options = useMemo(
    () => [
      ...(query.data?.items ?? []).map((crash) => ({
        value: CLAIM_FILE_REF.crash(crash.uuid),
        label: crashFileLabel(crash),
      })),
      ...(files.data?.items ?? []).map((file) => ({
        value: CLAIM_FILE_REF.file(file.uuid),
        label: incidentFileLabel(file),
      })),
    ],
    [query.data, files.data],
  );

  return { options, isLoading: query.isFetching || files.isFetching };
};
