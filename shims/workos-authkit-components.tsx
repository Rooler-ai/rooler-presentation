"use client";
/** PRESENTATION STAND-IN for `@workos-inc/authkit-nextjs/components`: a signed-in presenter. */
import type { ReactNode } from "react";

const user = { id: "presenter", email: "presenter@acme.test", firstName: "Acme", lastName: "Dispatcher" };

export const AuthKitProvider = ({ children }: { children: ReactNode }) => <>{children}</>;
export const useAuth = () => ({
  user,
  loading: false,
  organizationId: "presentation-org",
  role: "admin",
  permissions: [] as string[],
  signOut: async () => {},
  refreshAuth: async () => ({}),
  switchToOrganization: async () => ({}),
});
export const useAccessToken = () => ({
  accessToken: "presentation",
  loading: false,
  error: null,
  refresh: async () => "presentation",
  getAccessToken: async () => "presentation",
});
