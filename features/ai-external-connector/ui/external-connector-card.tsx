"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconLock01 } from "@/shared/ui/icons";
import { SettingRow, SettingsSection, SettingsSectionNotice } from "@/shared/ui/settings-page";

import { useExternalConnectorStatus } from "../hooks/use-external-settings";
import { ExternalConnectorSteps } from "./connect-steps";
import { ConnectorUrlField } from "./connector-url-field";

const ADMIN_PAGE_HREF = "/company-settings/external-assistants";

/**
 * Account settings › AI — the member's sections (spec §4), drawn like the admin
 * page (Administration › AI › External assistants): whether the organization has
 * the ChatGPT / Claude connector on and, when it does, the URL to paste and how.
 * Sections only — the route renders the page column and its header.
 */
export function ExternalConnectorCard() {
  const status = useExternalConnectorStatus();
  const canManage = useCan(PERMISSIONS.AI_EXTERNAL_MANAGE);

  if (status.isPending) return <Skeleton className="h-48 rounded-2xl" aria-busy="true" />;
  if (status.isError) {
    return (
      <CompactErrorFallback
        message="Couldn't load the connector status"
        onRetry={() => void status.refetch()}
      />
    );
  }

  if (!status.data.enabled) {
    return (
      <SettingsSection id="ai-external-connection" title="Connection">
        {canManage ? (
          <SettingRow
            label="Your organization hasn't turned this on."
            description="You can turn it on for everyone in Administration › AI › External assistants."
            control={
              <Button asChild className="h-9 rounded-[10px] px-4">
                <ScopedLink href={ADMIN_PAGE_HREF}>Turn on</ScopedLink>
              </Button>
            }
          />
        ) : (
          <p className="px-3 py-2.5 text-sm leading-5 text-label-secondary">
            Your organization hasn&apos;t turned this on. Ask an admin to enable it in Settings → AI
            → External assistants.
          </p>
        )}
      </SettingsSection>
    );
  }

  const readOnly = !status.data.allow_writes;
  return (
    <>
      <SettingsSection
        id="ai-external-url"
        title="Connector URL"
        description="Paste this into ChatGPT or Claude when adding Rooler as a connector."
        notice={
          readOnly ? (
            <SettingsSectionNotice icon={<IconLock01 aria-hidden="true" />}>
              Read only — you can ask questions, not make changes.
            </SettingsSectionNotice>
          ) : null
        }
      >
        <div className="px-3 py-2.5">
          {/* The helper is the section's description, so the field's own line is off. */}
          <ConnectorUrlField url={status.data.connector_url} hint={false} />
        </div>
      </SettingsSection>
      <SettingsSection id="ai-external-how-to-connect" title="How to connect">
        <div className="px-3 py-2.5">
          <ExternalConnectorSteps />
        </div>
      </SettingsSection>
    </>
  );
}
