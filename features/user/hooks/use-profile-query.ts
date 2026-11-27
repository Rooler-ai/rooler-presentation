"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { profileApi } from "../api/user-api";
import type { ProfileUpdateRequest, ProfileUpdateResponse } from "../api/user-api";

export const PROFILE_QUERY_KEY = ["profile"] as const;

/**
 * Hook to fetch the user profile with caching.
 */
export function useProfileQuery() {
  return useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: () => profileApi.get(),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook to update the user profile with cache invalidation.
 */
export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ProfileUpdateRequest) => profileApi.update(data),
    onSuccess: (data: ProfileUpdateResponse) => {
      // Update the cache with the fresh data returned from API
      queryClient.setQueryData(PROFILE_QUERY_KEY, data.profile);
      // Also invalidate just in case to ensure absolute fresh state
      void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEY });
    },
  });
}
