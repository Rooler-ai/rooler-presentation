"use client";

import { useState } from "react";

import { isGrantStale, useEmailGrantsQuery, type EmailGrant } from "@/entities/email";
import { ScanModeNotice, useMailboxPolicyQuery } from "@/entities/mail-security";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconMail02 } from "@/shared/ui/icons";
import { SettingRow, SettingsSection } from "@/shared/ui/settings-page";

import { MailboxListsSection } from "./mailbox-lists-section";
import { MailboxPolicyForm } from "./mailbox-policy-form";

/** Settings › Integrations — where a mailbox is connected (personal integrations). */
const CONNECT_EMAIL_HREF = "/settings/integrations";

function NoMailbox() {
  return (
    <Empty className="rounded-2xl border border-line bg-surface">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <IconMail02 />
        </EmptyMedia>
        <EmptyTitle>No mailbox connected</EmptyTitle>
        <EmptyDescription>
          Connect your email to have incoming messages checked for phishing, dangerous links and
          risky files.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild className="h-9">
          <ScopedLink href={CONNECT_EMAIL_HREF}>Connect email</ScopedLink>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function MailboxPicker({
  grants,
  value,
  onChange,
}: {
  grants: readonly EmailGrant[];
  value: string;
  onChange: (uuid: string) => void;
}) {
  return (
    <SettingsSection
      title="Mailbox"
      description="Settings and lists apply to one mailbox at a time."
    >
      <SettingRow
        label="Mailbox"
        control={
          <Select value={value} onValueChange={onChange}>
            <SelectTrigger className="h-8 w-64" aria-label="Mailbox">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {grants.map((grant) => (
                <SelectItem key={grant.uuid} value={grant.uuid}>
                  {grant.authenticated_email || grant.uuid}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
    </SettingsSection>
  );
}

/** The selected mailbox: scan-mode notice, the policy form, the personal lists. */
function MailboxSettings({ connectionUuid }: { connectionUuid: string }) {
  const policy = useMailboxPolicyQuery(connectionUuid);

  return (
    <>
      <ScanModeNotice scanMode={policy.data?.scan_mode} />
      <ReportingBoundary name="mail-security-mailbox-policy" variant="compact">
        {/* Data first: a failed background refetch keeps the data and must not unmount a dirty form. */}
        {policy.data ? (
          <MailboxPolicyForm key={policy.data.connection_uuid} policy={policy.data} />
        ) : policy.isError ? (
          <CompactErrorFallback
            message="Couldn't load this mailbox's mail security settings."
            onRetry={() => void policy.refetch()}
          />
        ) : (
          <Skeleton className="h-56 rounded-2xl" aria-busy />
        )}
      </ReportingBoundary>
      <ReportingBoundary name="mail-security-mailbox-lists" variant="compact">
        <MailboxListsSection connectionUuid={connectionUuid} />
      </ReportingBoundary>
    </>
  );
}

/**
 * Settings › Mail security › My mailbox — every user's own mailbox: what
 * happens to flagged messages, and the senders approved or blocked for it.
 * Several connected mailboxes get a picker (the first working one by default); none
 * points to Settings › Integrations. Needs `personal_integration:read` (the
 * policy and lists queries stay off without it).
 */
export function MailboxTab() {
  const canRead = useCan(PERMISSIONS.PERSONAL_INTEGRATION_READ);
  const grants = useEmailGrantsQuery(canRead);
  const [picked, setPicked] = useState<string | null>(null);

  if (!canRead) {
    return (
      <p className="text-sm text-label-secondary">
        You don&apos;t have access to your mailbox settings. Ask an admin for access to personal
        integrations.
      </p>
    );
  }

  if (grants.isError && !grants.data) {
    return (
      <CompactErrorFallback
        message="Couldn't load your connected mailboxes."
        onRetry={() => void grants.refetch()}
      />
    );
  }

  if (!grants.data) {
    return (
      <div className="flex flex-col gap-3" aria-busy>
        <Skeleton className="h-56 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    );
  }

  const list = grants.data;
  // Default to the first working mailbox; one removed meanwhile (realtime) falls back too.
  const selected =
    list.find((grant) => grant.uuid === picked) ??
    list.find((grant) => !isGrantStale(grant)) ??
    list[0];
  if (!selected) return <NoMailbox />;

  return (
    // `pb-20`: room under the last section for the floating Save bar.
    <div className="flex flex-col gap-3 pb-20">
      {list.length > 1 ? (
        <MailboxPicker grants={list} value={selected.uuid} onChange={setPicked} />
      ) : null}
      <MailboxSettings key={selected.uuid} connectionUuid={selected.uuid} />
    </div>
  );
}
