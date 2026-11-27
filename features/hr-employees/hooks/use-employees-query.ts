"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { employeeKeys } from "@/entities/employee";
import {
  hrEmployeesGetEmployee,
  hrEmployeesListEmployees,
  hrEmployeesUpdateEmployee,
} from "@/shared/api/generated/hr-employees/hr-employees";
import type {
  EmployeeRead,
  EmployeeUpdate,
  HrEmployeesListEmployeesParams,
} from "@/shared/api/generated/models";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { useScopeKey } from "@/shared/tenancy";

/** List params minus the cursor field the hook manages itself. */
export type EmployeesQueryParams = Omit<HrEmployeesListEmployeesParams, "page">;

/** The organization's office staff — every member who is not a driver. */
export const useInfiniteEmployeesQuery = (params: EmployeesQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const query = useInfiniteQuery({
    queryKey: employeeKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      hrEmployeesListEmployees({ ...params, limit, page: pageParam as number }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows: EmployeeRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};

/** One person — their page. A driver, or someone outside the selected companies, is a 404. */
export const useEmployeeQuery = (userUuid: string) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeeKeys.detail(scopeKey, userUuid),
    queryFn: () => hrEmployeesGetEmployee(userUuid),
    enabled: Boolean(scopeKey) && Boolean(userUuid),
    retry: false,
  });
};

/** Position, hire date, employment type, last day, notes — only the changed fields. */
export const useUpdateEmployeeMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: EmployeeUpdate }) =>
      hrEmployeesUpdateEmployee(uuid, data),
    // `all` also covers the positions in use: a new title is offered from now on.
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: employeeKeys.all(scopeKey) }),
  });
};
