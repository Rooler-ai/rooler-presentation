"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui";

import { departmentsApi } from "../api/requests";
import { departmentKeys } from "../api/query-keys";
import type { TaskRouteRead } from "../model/types";

/** Every area with its departments in order — `GET /core/task-routes` (`department:read`). */
export function useTaskRoutesQuery({ enabled = true }: { enabled?: boolean } = {}) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: departmentKeys.taskRoutes(scopeKey),
    queryFn: () => departmentsApi.taskRoutes(),
    enabled: enabled && Boolean(scopeKey),
  });
}

/**
 * Set an area's departments — `PUT /core/task-routes/{area}` (`department:update`).
 * `[]` is "Reset to automatic". The answer replaces the area in the cached list.
 */
export function useSetTaskRouteMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["departments", "task-routes", "set"],
    mutationFn: ({ area, departmentUuids }: { area: string; departmentUuids: string[] }) =>
      departmentsApi.setTaskRoute(area, { department_uuids: departmentUuids }),
    onSuccess: (updated) => {
      queryClient.setQueryData<TaskRouteRead[]>(departmentKeys.taskRoutes(scopeKey), (old) =>
        old?.map((route) => (route.area === updated.area ? updated : route)),
      );
    },
    onError: (error) => showApiErrorToast(error, "The task routing could not be saved."),
  });
}
