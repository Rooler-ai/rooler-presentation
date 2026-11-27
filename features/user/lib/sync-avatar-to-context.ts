import type { MeOrgContextResponse } from "@/shared/api/generated/models";
import { queryClient } from "@/shared/api/query-client";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";

/**
 * An avatar upload / removal answers the profile, not the context — but the
 * shell (sidebar footer) reads `user.avatar_url` off the context since the
 * backend carries it there. Patch the cached context in place rather than
 * refetching it: the new URL is known, and a refetch would re-run every
 * context observer for one field.
 */
export const syncAvatarToContext = (avatarUrl: string | null | undefined): void => {
  queryClient.setQueryData<MeOrgContextResponse>(AUTH_ME_QUERY_KEY, (old) =>
    old ? { ...old, user: { ...old.user, avatar_url: avatarUrl ?? null } } : old,
  );
};
