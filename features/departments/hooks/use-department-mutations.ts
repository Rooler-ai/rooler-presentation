"use client";

import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { DepartmentDetailRead, PageDepartmentRead } from "@/shared/api/generated/models";

import { departmentsApi } from "../api/requests";
import { departmentKeys } from "../api/query-keys";
import type { DepartmentCreate, DepartmentRead, DepartmentUpdate } from "../model/types";

type InfiniteListData = InfiniteData<PageDepartmentRead>;

/** Project the (detail) response onto the compact list-row shape. */
const toListRow = (d: DepartmentDetailRead): DepartmentRead => ({
  uuid: d.uuid,
  name: d.name,
  description: d.description,
  is_active: d.is_active,
  roles: d.roles,
  member_count: d.member_count,
  team_count: d.team_count,
  created_at: d.created_at,
  updated_at: d.updated_at,
  expose_email: d.expose_email,
  expose_phone: d.expose_phone,
  expose_timezone: d.expose_timezone,
  expose_work_schedule: d.expose_work_schedule,
  manager: d.manager,
  delegate: d.delegate,
  auto_assign: d.auto_assign,
});

/** Replace a single department in every cached list page (immutably). */
const patchRowInLists = (
  data: InfiniteListData | undefined,
  updated: DepartmentRead,
): InfiniteListData | undefined => {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: (page.items ?? []).map((item) => (item.uuid === updated.uuid ? updated : item)),
    })),
  };
};

/** Drop a single department from every cached list page (immutably). */
const removeRowFromLists = (
  data: InfiniteListData | undefined,
  uuid: string,
): InfiniteListData | undefined => {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: (page.items ?? []).filter((item) => item.uuid !== uuid),
    })),
  };
};

export function useCreateDepartmentMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: DepartmentCreate) => departmentsApi.create(data),
    onSuccess: (created) => {
      queryClient.setQueryData(departmentKeys.detail(scopeKey, created.uuid), created);
      void queryClient.invalidateQueries({ queryKey: departmentKeys.all(scopeKey) });
    },
  });
}

export function useUpdateDepartmentMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: DepartmentUpdate }) =>
      departmentsApi.update(uuid, data),
    // Patch the changed row + detail cache for an instant update, then refetch
    // the membership-derived data — no full page reload.
    onSuccess: (updated, { uuid }) => {
      queryClient.setQueryData(departmentKeys.detail(scopeKey, uuid), updated);
      queryClient.setQueriesData<InfiniteListData>(
        { queryKey: departmentKeys.lists(scopeKey) },
        (old) => patchRowInLists(old, toListRow(updated)),
      );
      // Membership may have changed (include/exclude). Refresh:
      // - the department's own Members table (`/departments/{uuid}/members`),
      // - the department detail (`/departments/{uuid}`) for member_count etc.,
      // - the flat member directory (`/departments/members`).
      void queryClient.invalidateQueries({
        queryKey: departmentKeys.members(scopeKey, uuid),
      });
      void queryClient.invalidateQueries({
        queryKey: departmentKeys.detail(scopeKey, uuid),
      });
      void queryClient.invalidateQueries({
        queryKey: departmentKeys.memberDirectories(scopeKey),
      });
      // A deactivated department may leave an area's routing (or its default).
      void queryClient.invalidateQueries({ queryKey: departmentKeys.taskRoutes(scopeKey) });
    },
  });
}

export function useDeleteDepartmentMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuid: string) => departmentsApi.remove(uuid),
    // Drop the row from the cached lists — no full reload.
    onSuccess: (_res, uuid) => {
      queryClient.removeQueries({ queryKey: departmentKeys.detail(scopeKey, uuid) });
      queryClient.setQueriesData<InfiniteListData>(
        { queryKey: departmentKeys.lists(scopeKey) },
        (old) => removeRowFromLists(old, uuid),
      );
      // A deleted department leaves every area it routed.
      void queryClient.invalidateQueries({ queryKey: departmentKeys.taskRoutes(scopeKey) });
    },
  });
}
