"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { roleEntityKeys } from "@/entities/role";
import type { RoleCreate, RoleUpdate } from "@/shared/api/generated/models";

import { rolesApi } from "../api/requests";

/** Invalidate every role read (list + details) for the active company. */
function useInvalidateRoles() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => queryClient.invalidateQueries({ queryKey: roleEntityKeys.all(scopeKey) });
}

export function useCreateRoleMutation() {
  const invalidate = useInvalidateRoles();
  return useMutation({
    mutationFn: (data: RoleCreate) => rolesApi.create(data),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateRoleMutation() {
  const invalidate = useInvalidateRoles();
  return useMutation({
    mutationFn: ({ roleUuid, data }: { roleUuid: string; data: RoleUpdate }) =>
      rolesApi.update(roleUuid, data),
    onSuccess: () => invalidate(),
  });
}

export function useDeleteRoleMutation() {
  const invalidate = useInvalidateRoles();
  return useMutation({
    mutationFn: (roleUuid: string) => rolesApi.remove(roleUuid),
    onSuccess: () => invalidate(),
  });
}
