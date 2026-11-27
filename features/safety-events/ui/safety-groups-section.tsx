"use client";

import { useState } from "react";

import {
  ConnectTelegramGroupDialog,
  DisconnectTelegramGroupDialog,
  groupNotifies,
  groupTitle,
  isGroupActive,
  useCanConnectTelegramGroup,
  useTelegramGroupsQuery,
  useUpdateTelegramGroupMutation,
  type WatchedGroup,
} from "@/entities/telegram-bot";
import type { GroupRead, SafetyEventSettingsRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Switch } from "@/shared/ui/components/switch";
import { SettingRow, SettingsSection } from "@/shared/ui/settings-page";

import { useInvalidateSafetyEventSettings } from "../hooks/use-safety-events";
import { ScopedLink } from "@/shared/ui";

const SAFETY_PURPOSES = ["safety_events"] as const;

type Row = { uuid: string; title?: string | null; status: string; group?: GroupRead };

/**
 * "Safety groups": the Telegram groups that receive safety events, each with
 * its safety switch (saves at once, `integration:update`) and Disconnect
 * (`integration:delete`), plus "Connect a group" — a safety-events `/connect`
 * code (`integration:create` + `safety_event:read`). With `integration:read`
 * the rows come from the company's group list (a group switched off here
 * stays in view until the page is left); without it, from `safety_groups`.
 */
export function SafetyGroupsSection({
  settings,
  refetchSettings,
}: {
  settings: SafetyEventSettingsRead;
  refetchSettings: () => unknown;
}) {
  const canList = useCan(PERMISSIONS.INTEGRATION_READ);
  const canSwitch = useCan(PERMISSIONS.INTEGRATION_UPDATE);
  const canDisconnect = useCan(PERMISSIONS.INTEGRATION_DELETE);
  const canConnect = useCanConnectTelegramGroup("safety_events");
  const groups = useTelegramGroupsQuery();
  const invalidateSettings = useInvalidateSafetyEventSettings();
  const refreshSettings = () => invalidateSettings().catch(logger.captureException);

  const [connectOpen, setConnectOpen] = useState(false);
  const [disconnecting, setDisconnecting] = useState<WatchedGroup | null>(null);
  // Switched during this visit — kept in view so a switch can be flipped back.
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());

  const fromList = canList && groups.data !== undefined;
  const rows: Row[] = fromList
    ? groups
        .data!.filter(
          (g) => groupNotifies(g.settings, "notify_safety_events") || touched.has(g.uuid),
        )
        .map((g) => ({ uuid: g.uuid, title: g.title, status: g.status, group: g }))
    : (settings.safety_groups ?? []);
  const otherCount = fromList ? groups.data!.filter(isGroupActive).length - rows.length : 0;

  return (
    <SettingsSection
      id="safety-events-groups"
      title="Safety groups"
      description="Telegram groups that receive safety events. A group connected for loads, requests, issues or PTI gets them only once switched on."
      action={
        canConnect ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 px-3"
            onClick={() => setConnectOpen(true)}
          >
            Connect a group
          </Button>
        ) : null
      }
    >
      {rows.length === 0 ? (
        <p className="px-3 py-2.5 text-sm text-label-secondary">
          {canList && groups.isPending ? "Loading groups…" : "No group receives safety events yet."}
        </p>
      ) : (
        rows.map((row) => (
          <SafetyGroupRow
            key={row.uuid}
            row={row}
            canSwitch={canSwitch && row.group !== undefined}
            canDisconnect={canDisconnect}
            onSwitch={() => setTouched((prev) => new Set(prev).add(row.uuid))}
            onSwitched={refreshSettings}
            onDisconnect={() => setDisconnecting(row)}
          />
        ))
      )}
      {canList ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
          <span className="text-label-secondary">
            {otherCount > 0
              ? `${otherCount} other connected ${otherCount === 1 ? "group doesn't" : "groups don't"} get safety events.`
              : "Loads, requests, issues and PTI are switched per group on the Telegram page."}
          </span>
          <ScopedLink
            href={`/company-settings/telegram`}
            className="font-medium text-accent-blue hover:underline"
          >
            Manage all group notifications
          </ScopedLink>
        </div>
      ) : null}

      {canConnect ? (
        <ConnectTelegramGroupDialog
          open={connectOpen}
          onOpenChange={(open) => {
            setConnectOpen(open);
            if (!open) void refreshSettings();
          }}
          purposes={SAFETY_PURPOSES}
          groups={canList ? groups.data : settings.safety_groups}
          poll={canList ? groups.refetch : refetchSettings}
        />
      ) : null}
      <DisconnectTelegramGroupDialog
        group={disconnecting}
        onClose={() => setDisconnecting(null)}
        onChanged={refreshSettings}
      />
    </SettingsSection>
  );
}

function SafetyGroupRow({
  row,
  canSwitch,
  canDisconnect,
  onSwitch,
  onSwitched,
  onDisconnect,
}: {
  row: Row;
  canSwitch: boolean;
  canDisconnect: boolean;
  /** Before the write — keeps the row in view while it flips off. */
  onSwitch: () => void;
  onSwitched: () => unknown;
  onDisconnect: () => void;
}) {
  const update = useUpdateTelegramGroupMutation({ onChanged: onSwitched });
  const switchId = `safety-group-${row.uuid}`;
  const left = !isGroupActive(row);
  return (
    <SettingRow
      label={groupTitle(row)}
      htmlFor={row.group ? switchId : undefined}
      description={
        left
          ? "The bot was removed from this group. Send /connect there again to bring it back."
          : undefined
      }
      warning={row.group?.last_error && !left ? row.group.last_error : undefined}
      control={
        <>
          {canDisconnect ? (
            <Button
              type="button"
              variant="ghost"
              className="h-8 px-2.5 text-label-secondary"
              onClick={onDisconnect}
            >
              Disconnect
            </Button>
          ) : null}
          {row.group ? (
            <Switch
              id={switchId}
              aria-label={`Safety events in ${groupTitle(row)}`}
              checked={groupNotifies(row.group.settings, "notify_safety_events")}
              disabled={!canSwitch || update.isPending}
              onCheckedChange={(on) => {
                onSwitch();
                update.mutate({ groupUuid: row.uuid, notify: "notify_safety_events", on });
              }}
            />
          ) : null}
        </>
      }
    />
  );
}
