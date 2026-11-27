"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";

import { SegmentedControl, useScopedRouter } from "@/shared/ui";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import {
  MAIL_SECURITY_TABS,
  MAIL_SECURITY_TAB_LABELS,
  MAIL_SECURITY_TAB_PARAM,
  isMailSecurityTab,
  mailSecuritySettingsHref,
  pickMailSecurityTab,
  type MailSecurityTab,
} from "../model/tabs";
import { MailboxTab } from "./mailbox/mailbox-tab";
import { VerdictsTab } from "./verdicts/verdicts-tab";

const TAB_CONTENT: Record<MailSecurityTab, () => ReactNode> = {
  mailbox: () => <MailboxTab />,
  verdicts: () => <VerdictsTab />,
};

const TAB_OPTIONS = MAIL_SECURITY_TABS.map((value) => ({
  value,
  label: MAIL_SECURITY_TAB_LABELS[value],
}));

/**
 * Settings › Mail security (`/{org}/settings/mail-security`, no `?company=`;
 * organization-level): My mailbox (default) and Verdicts, one per `?tab=`,
 * switched with `router.replace` (no history entry per tab). The overview and
 * advisories live under Cyber defense, the organization's policy under
 * Administration. Each tab sits in its own `ReportingBoundary`.
 */
export function MailSecuritySettingsPage() {
  const router = useScopedRouter();
  const tab = pickMailSecurityTab(useSearchParams().get(MAIL_SECURITY_TAB_PARAM));

  const onTabChange = (next: string) => {
    if (!isMailSecurityTab(next) || next === tab) return;
    router.replace(mailSecuritySettingsHref(next), { scroll: false });
  };

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-4">
      <SettingsPageHeader
        title="Mail security"
        description="Warnings on suspicious email, the senders you trust or block, and what was caught."
        actions={
          <SegmentedControl
            ariaLabel="Mail security section"
            value={tab}
            onValueChange={onTabChange}
            options={TAB_OPTIONS}
          />
        }
      />
      <ReportingBoundary key={tab} name={`mail-security-${tab}`}>
        {TAB_CONTENT[tab]()}
      </ReportingBoundary>
    </div>
  );
}
