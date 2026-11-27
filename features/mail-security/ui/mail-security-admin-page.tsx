"use client";

import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { OrganizationTab } from "./organization/organization-tab";

/**
 * Administration › General › Mail security (`mail_security:read`; editable
 * with `mail_security:manage`): the Off / Trial / On switch, the
 * organization's policy and its approve / block lists. Organization-level —
 * works under any company selection.
 */
export function MailSecurityAdminPage() {
  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Mail security"
        description="How suspicious email is handled across the organization, and the senders it trusts or blocks."
      />
      <ReportingBoundary name="mail-security-organization">
        <OrganizationTab />
      </ReportingBoundary>
    </div>
  );
}
