"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { MeOrgContextResponse } from "@/shared/api/generated/models";
import { useAuthMeCache } from "@/shared/auth/auth-me-cache";
import { reportMessage } from "@/shared/lib/monitoring";
import { orgSegmentFromPathname, segmentNamesOrganization, type OrgSegment } from "./org-segment";

/** The organization the `/{orgSlug}` tree belongs to — `MeOrganization` from `/auth/me/context`. */
export type TenancyOrganization = {
  readonly uuid: string;
  readonly name: string;
  readonly slug: string;
};

const TenancyContext = createContext<TenancyOrganization | null>(null);

/**
 * Mounted once by `app/[org]/layout.tsx`. Another organization is another
 * `/{org}` tree, so the value is static per mount: it is memoised on the three
 * fields, and a parent passing a fresh object literal on every render does not
 * re-render the consumers.
 */
export const TenancyProvider = ({
  organization,
  children,
}: {
  organization: TenancyOrganization;
  children: ReactNode;
}) => {
  const { uuid, name, slug } = organization;
  const stable = useMemo<TenancyOrganization>(() => ({ uuid, name, slug }), [uuid, name, slug]);
  return <TenancyContext.Provider value={stable}>{children}</TenancyContext.Provider>;
};

const EMPTY_ORGANIZATION: TenancyOrganization = Object.freeze({ uuid: "", name: "", slug: "" });

/**
 * Pure: the session's organization when the URL's org segment names it, else
 * `null` — a global route, another organization's slug, a legacy company uuid
 * (the layout redirects it) or a context not cached yet.
 */
export const organizationOfSegment = (
  segment: OrgSegment | null,
  organization: TenancyOrganization | null | undefined,
): TenancyOrganization | null =>
  organization && segmentNamesOrganization(segment, organization)
    ? { uuid: organization.uuid, name: organization.name, slug: organization.slug }
    : null;

/**
 * The "outside the provider" message goes out once per page load, not once
 * per render — `useOrg` sits under every scoped query, so one mis-mounted
 * consumer would otherwise report on every re-render (same rule as F119).
 */
let reportedOutsideProvider = false;

/**
 * The organization of the current page, or `null` on a global route.
 *
 * Under `app/[org]/` it is the provider's value. Above the provider — the
 * root layout's providers (realtime, email, telegram, PostHog scope, the
 * upgrade dialog) are mounted in `app/layout.tsx`, outside the `[org]` tree —
 * it is resolved from the same two sources the layout used: the URL's org
 * segment and the organization in the auth-me cache (seeded by the layout, so
 * it is there on the first client render). A segment that is not the session's
 * organization is `null`, never a guess.
 */
export const useOrgOptional = (): TenancyOrganization | null => {
  const fromContext = useContext(TenancyContext);
  const pathname = usePathname();
  const organization = useAuthMeCache<Pick<MeOrgContextResponse, "organization">>()?.organization;
  return useMemo(
    () => fromContext ?? organizationOfSegment(orgSegmentFromPathname(pathname), organization),
    [fromContext, pathname, organization],
  );
};

/**
 * The organization of the current page. Throws in development outside
 * `/[org]`; in production it reports once and returns an empty organization,
 * so the page degrades to failing requests instead of a white screen.
 */
export const useOrg = (): TenancyOrganization => {
  const organization = useOrgOptional();
  if (organization) return organization;

  if (process.env.NODE_ENV !== "production") {
    throw new Error(
      "[useOrg] called outside `/[org]`. Mount the component under `app/[org]/…` " +
        "or use `useOrgOptional()` on a global route.",
    );
  }
  if (!reportedOutsideProvider) {
    reportedOutsideProvider = true;
    reportMessage("[useOrg] called outside /[org]", {
      tags: { source: "tenancy" },
      fingerprint: ["tenancy-outside-org"],
    });
  }
  return EMPTY_ORGANIZATION;
};
