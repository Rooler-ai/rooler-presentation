"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  fleetInsuranceConfirmDocument,
  fleetInsuranceUploadDocument,
} from "@/shared/api/generated/fleet-insurance/fleet-insurance";
import type { DocumentConfirm, InsuranceDocumentDetail } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";

import { fleetInsuranceKeys } from "../api/query-keys";
import { CERTIFICATE_KIND } from "../model/certificate";
import { useRefreshOutsideInsurance } from "./use-refresh-outside";
import { useScopeKey } from "@/shared/tenancy";

/**
 * `POST /fleet/insurance/documents` with `kind=certificate` — 202 with the
 * document `reading`. Seeds its detail so the "Reading…" card shows at once
 * (`useInsuranceDocumentQuery` then polls it) and puts it on the Documents list.
 */
export function useUploadCertificateMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const refreshList = () =>
    queryClient.invalidateQueries({ queryKey: fleetInsuranceKeys.documentsAll(scopeKey) });
  return useMutation({
    mutationFn: (file: File) => fleetInsuranceUploadDocument({ kind: CERTIFICATE_KIND, file }),
    onSuccess: (detail: InsuranceDocumentDetail) => {
      queryClient.setQueryData(fleetInsuranceKeys.document(scopeKey, detail.uuid), detail);
      void refreshList().catch(logger.captureException);
    },
    onError: () => {
      // A refused file can still have been stored (the documents list shows it).
      void refreshList().catch(logger.captureException);
    },
  });
}

/**
 * `POST …/confirm` for a certificate. The coverages it created or updated,
 * the documents and every other insurance read are stale afterwards — the
 * whole fleet-insurance slice (coverages + documents keys) is refreshed, and
 * the truck / trailer / compliance views with it.
 */
export function useConfirmCertificateMutation(documentUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const refreshOutside = useRefreshOutsideInsurance();
  return useMutation({
    mutationFn: (body: DocumentConfirm) => fleetInsuranceConfirmDocument(documentUuid, body),
    onSuccess: (detail: InsuranceDocumentDetail) => {
      queryClient.setQueryData(fleetInsuranceKeys.document(scopeKey, detail.uuid), detail);
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: fleetInsuranceKeys.coverages(scopeKey) }),
        queryClient.invalidateQueries({ queryKey: fleetInsuranceKeys.all(scopeKey) }),
        refreshOutside(),
      ]).catch(logger.captureException);
    },
  });
}
