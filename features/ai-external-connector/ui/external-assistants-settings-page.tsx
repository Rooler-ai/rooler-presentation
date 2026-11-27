"use client";

import { formatDistanceToNow } from "date-fns";

import type { ExternalSettingsRead } from "@/shared/api/generated/models";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import { SettingsPageHeader, SettingsSection } from "@/shared/ui/settings-page";

import { useExternalSettings } from "../hooks/use-external-settings";
import { ExternalCallsActivity } from "./activity/external-calls-activity";
import { ConnectorUrlField } from "./connector-url-field";
import { AreasSection } from "./settings/areas-section";
import { HowToConnectSection } from "./settings/how-to-connect-section";
import { MasterSwitchSection } from "./settings/master-switch-section";
import { PermissionSections } from "./settings/permission-sections";

function lastChangedLabel(settings: ExternalSettingsRead | undefined): string | null {
  if (!settings?.uuid || !settings.updated_at) return null;
  const date = new Date(settings.updated_at);
  if (Number.isNaN(date.getTime())) return null;
  return `Last changed ${formatDistanceToNow(date, { addSuffix: true })}`;
}

/** Spec §3.1 B–F, H: every control saves on change (§3.2), so there is no Save bar. */
function ExternalAssistantsSettings({ settings }: { settings: ExternalSettingsRead }) {
  return (
    <>
      <MasterSwitchSection enabled={settings.enabled} />

      <SettingsSection
        id="external-assistants-url"
        title="Connector URL"
        description="Paste this into ChatGPT or Claude when adding Rooler as a connector."
      >
        <div className="px-3 py-2.5">
          {/* The helper is the section's description, so the field's own line is off. */}
          <ConnectorUrlField
            url={settings.connector_url}
            disabled={!settings.enabled}
            hint={false}
          />
        </div>
      </SettingsSection>

      <PermissionSections
        enabled={settings.enabled}
        allowWrites={settings.allow_writes}
        riskyWrites={settings.risky_writes}
      />

      <AreasSection settings={settings} />

      {/* G — the audit log stays usable while the connector is off. */}
      <ReportingBoundary name="external-calls-activity" variant="compact">
        <ExternalCallsActivity />
      </ReportingBoundary>

      <HowToConnectSection />
    </>
  );
}

/**
 * Administration › AI › External assistants (docs/guides/ai/external-connector-frontend-spec.md
 * §3): the organization's ChatGPT / Claude connector — the master switch, what it
 * may do, the areas it may use, its audit log and the connect steps. The route is
 * guarded by `ai:external_manage`, so everyone here can change every control.
 */
export function ExternalAssistantsSettingsPage() {
  const query = useExternalSettings();
  const lastChanged = lastChangedLabel(query.data);

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-4">
      <SettingsPageHeader
        title="ChatGPT & Claude"
        description="Let your team use Rooler from their own ChatGPT or Claude. Everyone acts as themselves, with their own Rooler permissions."
        actions={
          lastChanged ? (
            <span className="text-xs leading-[18px] text-label-tertiary">{lastChanged}</span>
          ) : undefined
        }
      />
      {query.isPending ? (
        <Skeleton className="h-48 rounded-2xl" aria-busy />
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the connector settings."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ExternalAssistantsSettings settings={query.data} />
      )}
    </div>
  );
}
