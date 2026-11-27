"use client";

import { getInitials } from "@/shared/lib/format";
import { cn } from "@/shared/lib/cn";
import { useHasRole } from "@/shared/rbac";

/** The h-9 rounded-[10px] chip frame every pill/button in the org card shares. */
export const orgChipClass =
  "flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-sm leading-5 font-medium";

/**
 * Active/Inactive pill (Figma 3606:65692): green text on the shared chip
 * frame when active; inactive turns both the text AND the border red.
 */
export const CompanyStatusPill = ({ isActive }: { isActive: boolean }) => (
  <span
    className={cn(
      orgChipClass,
      "w-[72px] justify-center",
      isActive ? "text-accent-green" : "border-accent-red text-accent-red",
    )}
  >
    {isActive ? "Active" : "Inactive"}
  </span>
);

/** Billing-plan pill — plan name in green on the grey card fill. */
export const BillingPlanPill = ({ name }: { name: string }) => (
  <span className={cn(orgChipClass, "bg-surface-secondary text-accent-green")}>{name}</span>
);

/** 36px circular company logo; initials when the company has none. */
export const CompanyLogoAvatar = ({
  name,
  logoUrl,
  className,
}: {
  name: string;
  logoUrl?: string | null;
  className?: string;
}) =>
  logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- remote logo host is not configured for next/image
    <img
      src={logoUrl}
      alt=""
      className={cn("size-9 shrink-0 rounded-full border border-line object-cover", className)}
    />
  ) : (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-secondary text-xs font-semibold text-label-secondary",
        className,
      )}
      aria-hidden
    >
      {getInitials(name)}
    </span>
  );

/** Label/value row of the org & company cards — 132px label column. */
export const OrgInfoRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-start gap-2 text-sm leading-5 font-medium">
    <span className="w-[132px] shrink-0 text-label-secondary">{label}</span>
    <span className="min-w-0 text-label">{children}</span>
  </div>
);

/**
 * Org/company edits (`PATCH /core/organization`, `PATCH /companies/{uuid}`,
 * logo, activate/deactivate) are owner/admin-gated server-side; the UI hides
 * (never disables) the write affordances for everyone else.
 */
export const useIsOrgAdmin = (): boolean => {
  const isOwner = useHasRole("owner");
  const isAdmin = useHasRole("admin");
  return isOwner || isAdmin;
};

/**
 * Company CREATE is stricter than the other writes: `POST /companies`
 * answers 403 "Owner access required" to an admin (verified live 2026-09-05),
 * so "Add company" shows for owners only.
 */
export const useIsOrgOwner = (): boolean => useHasRole("owner");
