"use client";

import { useMemo, useState } from "react";

import {
  ConnectTelegramGroupDialog,
  DisconnectTelegramGroupDialog,
  GROUP_NOTIFY_OPTIONS,
  groupNotifies,
  groupTitle,
  isGroupActive,
  useTelegramGroupsQuery,
  useUpdateTelegramGroupMutation,
  type WatchedGroup,
} from "@/entities/telegram-bot";
import type { GroupRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Switch } from "@/shared/ui/components/switch";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingRow, SettingsSection } from "@/shared/ui/settings-page";

import { connectPurposesFor, sortGroups } from "../lib/telegram-settings";

/**
 * "Groups": every Telegram group connected to the company with its five
 * `notify_*` switches (each saves at once, `integration:update`), Disconnect
 * (`integration:delete`) and "Connect a group" (`integration:create`; a
 * safety-events group also needs `safety_event:read`).
 */
export function TelegramGroupsSection() {
  const groups = useTelegramGroupsQuery();
  const canSwitch = useCan(PERMISSIONS.INTEGRATION_UPDATE);
  const canDisconnect = useCan(PERMISSIONS.INTEGRATION_DELETE);
  const canCreate = useCan(PERMISSIONS.INTEGRATION_CREATE);
  const canReadSafetyEvents = useCan(PERMISSIONS.SAFETY_EVENT_READ);
  const purposes = useMemo(
    () => connectPurposesFor({ canCreate, canReadSafetyEvents }),
    [canCreate, canReadSafetyEvents],
  );

  const [connectOpen, setConnectOpen] = useState(false);
  const [disconnecting, setDisconnecting] = useState<WatchedGroup | null>(null);
  const rows = useMemo(() => (groups.data ? sortGroups(groups.data) : []), [groups.data]);

  return (
    <SettingsSection
      id="telegram-groups"
      title="Groups"
      description="Add the bot to a Telegram group and connect it to post what happens in Rooler there. Choose what each group gets."
      action={
        purposes.length > 0 ? (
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
      {groups.isPending ? (
        <div className="px-3 py-2.5">
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
      ) : groups.isError ? (
        <div className="px-3 py-2.5">
          <CompactErrorFallback
            message="Couldn't load the groups."
            onRetry={() => void groups.refetch()}
          />
        </div>
      ) : rows.length === 0 ? (
        <p className="px-3 py-2.5 text-sm text-label-secondary">
          No Telegram group is connected yet.
        </p>
      ) : (
        rows.map((group) => (
          <GroupRow
            key={group.uuid}
            group={group}
            canSwitch={canSwitch}
            canDisconnect={canDisconnect}
            onDisconnect={() => setDisconnecting(group)}
          />
        ))
      )}

      {purposes.length > 0 ? (
        <ConnectTelegramGroupDialog
          open={connectOpen}
          onOpenChange={setConnectOpen}
          purposes={purposes}
          groups={groups.data}
          poll={groups.refetch}
        />
      ) : null}
      <DisconnectTelegramGroupDialog group={disconnecting} onClose={() => setDisconnecting(null)} />
    </SettingsSection>
  );
}

function GroupRow({
  group,
  canSwitch,
  canDisconnect,
  onDisconnect,
}: {
  group: GroupRead;
  canSwitch: boolean;
  canDisconnect: boolean;
  onDisconnect: () => void;
}) {
  const active = isGroupActive(group);
  const title = groupTitle(group);
  return (
    <SettingRow
      label={title}
      description={
        active
          ? `Connected ${formatDate(group.connected_at)}`
          : "The bot was removed from this group. Send /connect there again to bring it back."
      }
      warning={active && group.last_error ? group.last_error : undefined}
      control={
        canDisconnect ? (
          <Button
            type="button"
            variant="ghost"
            className="h-8 px-2.5 text-label-secondary"
            onClick={onDisconnect}
          >
            Disconnect
          </Button>
        ) : null
      }
    >
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-6 gap-y-2">
        {GROUP_NOTIFY_OPTIONS.map((option) => (
          <NotifySwitch
            key={option.key}
            group={group}
            option={option}
            disabled={!canSwitch || !active}
          />
        ))}
      </ul>
    </SettingRow>
  );
}

function NotifySwitch({
  group,
  option,
  disabled,
}: {
  group: GroupRead;
  option: (typeof GROUP_NOTIFY_OPTIONS)[number];
  disabled: boolean;
}) {
  const update = useUpdateTelegramGroupMutation();
  const id = `telegram-group-${group.uuid}-${option.key}`;
  return (
    <li className="flex items-center gap-2.5" title={option.description}>
      <Switch
        id={id}
        checked={groupNotifies(group.settings, option.key)}
        disabled={disabled || update.isPending}
        onCheckedChange={(on) => update.mutate({ groupUuid: group.uuid, notify: option.key, on })}
      />
      <label htmlFor={id} className="text-sm text-label">
        {option.label}
      </label>
    </li>
  );
}
