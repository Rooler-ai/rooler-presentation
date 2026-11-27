"use client";
/**
 * Everything the app's components expect around them, with presentation data:
 * the auth/me cache (every permission, every feature on — the deck shows any
 * screen), the tenancy context for `/acme-inc`, React Query, tooltips, theme.
 * Mirrors what `app/[org]/layout.tsx` + the root providers do in the app.
 */
import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/shared/api/query-client";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";
import { mockFeatureAccess } from "@/shared/feature-access/mock-feature-access";
import { FeatureKey } from "@/shared/api/generated/models";
import { PERMISSIONS } from "@/shared/rbac/permissions";
import { TenancyProvider } from "@/shared/tenancy/tenancy-context";
import { TooltipProvider } from "@/shared/ui/components/tooltip";
import { CalendarProvider } from "@/features/calendar/ui/event-calendar/calendar-context";

export const ORG = { uuid: "00000000-0000-4000-8000-0000000000aa", name: "Acme Inc", slug: "acme-inc" };
export const COMPANY_ID = "ff19adbc-6afc-40fc-94bb-334c4f2dbd4d";

let seeded = false;
const seed = () => {
  if (seeded) return;
  seeded = true;
  const payload = mockFeatureAccess(queryClient, {
    companyId: COMPANY_ID,
    plan: "enterprise" as never,
    enabled: Object.values(FeatureKey),
    permissions: Object.values(PERMISSIONS),
  });
  queryClient.setQueryData(AUTH_ME_QUERY_KEY, {
    ...payload,
    user: { ...payload.user, first_name: "Acme", last_name: "Dispatcher", email: "dispatch@acme.test" },
    organization: ORG,
    companies: payload.companies.map((c) => ({ ...c, name: "Acme Logistics" })),
  });
};

export function PresentationProviders({ children }: { children: ReactNode }) {
  seed();
  return (
    <QueryClientProvider client={queryClient}>
      <TenancyProvider organization={ORG}>
        <TooltipProvider delayDuration={200}>
          <CalendarProvider>{children}</CalendarProvider>
        </TooltipProvider>
      </TenancyProvider>
    </QueryClientProvider>
  );
}
