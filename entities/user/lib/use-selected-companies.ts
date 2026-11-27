"use client";

import { useMemo } from "react";
import type { UserCompany } from "@/shared/api/types";
import { useCompanySelection } from "@/shared/tenancy";
import { useMe } from "../model/use-me";
import { selectCompanies } from "./select-companies";

/**
 * The accessible companies the page is scoped to — every row of
 * `/auth/me/context.companies` for `all`, the selected rows otherwise. The
 * source for a company column or badge, picker options and per-company
 * breakdowns. Never the selection itself (`useCompanySelection`) and never
 * a write target (`useSingleCompanyId` / `useTargetCompanyUuid`).
 */
export const useSelectedCompanies = (): UserCompany[] => {
  const selection = useCompanySelection();
  const { companies } = useMe();
  return useMemo(() => selectCompanies(selection, companies), [selection, companies]);
};
