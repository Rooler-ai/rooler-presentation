"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { IconInfoCircle } from "@/shared/ui/icons";
import { SettingsSectionNotice } from "@/shared/ui/settings-page";

export const MAIL_SECURITY_OFF_MESSAGE = "Mail security is switched off by your organization.";
export const MAIL_SECURITY_SHADOW_MESSAGE =
  "Mail security is in a trial run: messages are scanned and verdicts are recorded here, but your users don't see any warnings, actions or digests. Switch it on in Organization when you're ready.";

export type ScanModeNoticeProps = {
  /**
   * The organization's `scan_mode` — from `useOrgPolicyQuery()` (admins) or
   * `useMailboxPolicyQuery()` (everyone; the org policy is a 403 for users).
   * `undefined` while loading renders nothing.
   */
  scanMode: string | null | undefined;
  className?: string;
};

/**
 * Says why the page is quiet instead of an empty state. `off` → "switched off by
 * your organization" for everyone; `shadow` (the admin's trial run) → the
 * trial note for viewers with `mail_security:read`, nothing for everyone else
 * (users see nothing in a trial); `enforce` (the default, or unknown /
 * loading) → nothing.
 */
export function ScanModeNotice({ scanMode, className }: ScanModeNoticeProps) {
  const canReadOrg = useCan(PERMISSIONS.MAIL_SECURITY_READ);
  const message =
    scanMode === "off"
      ? MAIL_SECURITY_OFF_MESSAGE
      : scanMode === "shadow" && canReadOrg
        ? MAIL_SECURITY_SHADOW_MESSAGE
        : null;
  if (!message) return null;
  return (
    <div role="status" className={className}>
      <SettingsSectionNotice icon={<IconInfoCircle className="text-label-tertiary" />}>
        {message}
      </SettingsSectionNotice>
    </div>
  );
}
