"use client";

import { useCallback, useMemo } from "react";

import {
  companySelection,
  companyUuidToSend,
  serializeCompanySelection,
  useCompanySelection,
  useKnownAccessibleCompanies,
  useSingleCompanyId,
  type CompanyChoiceRow,
} from "@/shared/tenancy";

/**
 * Where an asset create lands: a company uuid, `null` for the organization's
 * unassigned pool, `undefined` to leave `company_uuid` out (the backend then
 * defaults to the one selected company).
 */
export type CreateCompanyTarget = string | null | undefined;

export interface WidenedSelection {
  /** The `?company=` value the wizard's URL should carry from here on. */
  companyParam: string;
  /** For the toast — widening the user's selection must be said, not done silently. */
  companyName: string;
}

export interface CreateCompanyTargetTools {
  /**
   * The `company_uuid` for the create, from the form's `CompanyField` value:
   * under one selected company the field is hidden and the id left out
   * (`undefined`), under several the pick, or `null` = the pool when the
   * operator chose "Unassigned". Never a scope key.
   */
  resolve: (picked: string) => CreateCompanyTarget;
  /**
   * A row created at a company outside a narrowed `?company=a,b` would 404 on
   * the wizard's next step and be missing from the list it returns to, so the
   * selection is widened by that one company; `null` when nothing changes
   * (`all`, the pool, or a company already selected).
   */
  widen: (target: CreateCompanyTarget) => WidenedSelection | null;
}

/**
 * Shared by the three asset wizards (truck, trailer, driver): the one place
 * that turns a `CompanyField` pick into the request's company target and the
 * URL's widened selection. Lives here until a `shared/tenancy` home exists.
 */
export function useCreateCompanyTarget(): CreateCompanyTargetTools {
  const single = useSingleCompanyId();
  const selection = useCompanySelection();
  // `MeCompany` rows — typed as chooser rows so the name is readable (same cast `CompanyField` makes).
  const companies: readonly CompanyChoiceRow[] | undefined = useKnownAccessibleCompanies();

  const resolve = useCallback(
    (picked: string): CreateCompanyTarget => {
      const sent = companyUuidToSend(picked, single);
      if (sent !== undefined) return sent;
      // Nothing to send: under one company that means "default to it"; under
      // several it means the operator left the asset unassigned — say so with
      // an explicit null, so a header migration can never pool a row silently.
      return single === null ? null : undefined;
    },
    [single],
  );

  const widen = useCallback(
    (target: CreateCompanyTarget): WidenedSelection | null => {
      if (!target || selection.kind !== "companies") return null;
      if (selection.ids.some((id) => id.toLowerCase() === target.toLowerCase())) return null;
      const companyParam = serializeCompanySelection(companySelection([...selection.ids, target]));
      if (!companyParam) return null;
      const companyName =
        companies?.find((company) => company.uuid.toLowerCase() === target.toLowerCase())?.name ??
        "That company";
      return { companyParam, companyName };
    },
    [selection, companies],
  );

  return useMemo(() => ({ resolve, widen }), [resolve, widen]);
}
