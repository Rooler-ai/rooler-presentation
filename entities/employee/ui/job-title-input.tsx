"use client";

import type { ComponentProps } from "react";
import { useQuery } from "@tanstack/react-query";

import { hrEmployeesEmployeeJobTitles } from "@/shared/api/generated/hr-employees/hr-employees";
import { useScopeKey } from "@/shared/tenancy";
import { SuggestInput } from "@/shared/ui/suggest-input";

import { employeeKeys } from "../api/query-keys";

const NO_TITLES: readonly string[] = [];

/**
 * The positions the organization already uses (`GET /hr/employees/job-titles`,
 * A–Z, one spelling per title) — the whole organization's vocabulary, whatever
 * companies are selected. It needs `employee:read`: a form shown to people
 * without it passes `enabled: false`, and they simply type.
 */
export const useJobTitlesQuery = (options: { enabled?: boolean } = {}) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeeKeys.jobTitles(scopeKey),
    queryFn: () => hrEmployeesEmployeeJobTitles(),
    enabled: Boolean(scopeKey) && (options.enabled ?? true),
    staleTime: 60_000,
  });
};

/**
 * The "Position" field: offers the positions already in use so the same job is
 * not spelled three ways, and still takes a new one.
 */
export function JobTitleInput({
  suggest = true,
  ...props
}: Omit<ComponentProps<typeof SuggestInput>, "suggestions"> & {
  /** `false` for a viewer without `employee:read`: the list is not asked for. */
  suggest?: boolean;
}) {
  const { data } = useJobTitlesQuery({ enabled: suggest });
  return <SuggestInput {...props} suggestions={data?.items ?? NO_TITLES} />;
}
