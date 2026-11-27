"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";

import { resolveTargetCompanyUuid, TARGET_COMPANY_PARAM } from "./company-uuid";
import { useCompanySelection, useKnownAccessibleCompanies, useSingleCompanyId } from "./hooks";

/**
 * The company a create form writes to: the form's own pick, else the
 * `?target_company=` hint (a company of the current selection only), else
 * `useSingleCompanyId()`. `null` = several companies are possible and nothing
 * chose one yet — the form shows `<CompanyField>`. Never narrows `?company=`
 * and reads no cookie; the hint is the page's URL, which `scopedHref` never
 * propagates.
 */
export const useTargetCompanyUuid = (picked?: string | null): string | null => {
  const targetParam = useSearchParams().get(TARGET_COMPANY_PARAM);
  const selection = useCompanySelection();
  const accessible = useKnownAccessibleCompanies();
  const singleCompanyId = useSingleCompanyId();
  return useMemo(
    () => resolveTargetCompanyUuid({ picked, targetParam, selection, accessible, singleCompanyId }),
    [picked, targetParam, selection, accessible, singleCompanyId],
  );
};
