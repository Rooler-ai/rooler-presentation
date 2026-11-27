"use client";

import { useAuth, useAccessToken } from "@workos-inc/authkit-nextjs/components";
import { UserSecurity, UserSessions, WorkOsWidgets } from "@workos-inc/widgets";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { SettingsSection } from "@/shared/ui/settings-page";
import "@radix-ui/themes/styles.css";

/**
 * The two section placeholders. The lazy chunk's loading state repeats them
 * (it cannot import this file without pulling WorkOS into the eager bundle).
 */
function UserSecuritySkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy>
      <Skeleton className="h-48 rounded-2xl" />
      <Skeleton className="h-48 rounded-2xl" />
    </div>
  );
}

/**
 * UserSecurityWidget — the WorkOS UserSecurity (sign-in methods, two-factor) and
 * UserSessions widgets as two settings sections. The page renders the header.
 */
export function UserSecurityWidget() {
  const { user, loading: isAuthLoading, sessionId } = useAuth();
  const { accessToken } = useAccessToken();

  if (isAuthLoading) {
    return <UserSecuritySkeleton />;
  }

  if (!user || !accessToken) {
    return null;
  }

  return (
    <WorkOsWidgets>
      <div className="flex flex-col gap-3">
        <SettingsSection
          id="account-security"
          title="Account security"
          description="Your sign-in methods and two-factor authentication."
        >
          <div className="p-3">
            <UserSecurity authToken={accessToken as string} />
          </div>
        </SettingsSection>
        <SettingsSection
          id="active-sessions"
          title="Active sessions"
          description="Devices signed in to your account."
        >
          <div className="p-3">
            <UserSessions
              authToken={accessToken as string}
              currentSessionId={sessionId as string}
            />
          </div>
        </SettingsSection>
      </div>
    </WorkOsWidgets>
  );
}
