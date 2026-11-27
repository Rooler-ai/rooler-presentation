"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrLeaveRequestsApi } from "../api/requests";
import { hrLeaveRequestsKeys } from "../api/query-keys";
import type { LeaveSettingsWrite } from "../model/types";

/** The one selected company's leave settings (the page is behind `RequireSingleCompany`). */
export function useLeaveSettingsQuery() {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrLeaveRequestsKeys.settings(scopeKey),
    queryFn: () => hrLeaveRequestsApi.getSettings(),
    enabled: Boolean(scopeKey),
  });
}

export function useSaveLeaveSettingsMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: LeaveSettingsWrite) => hrLeaveRequestsApi.putSettings(data),
    onSuccess: (read) => {
      queryClient.setQueryData(hrLeaveRequestsKeys.settings(scopeKey), read);
    },
  });
}
