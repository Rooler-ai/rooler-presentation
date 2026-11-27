"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  ConnectTelegramGroupDialog,
  DisconnectTelegramGroupDialog,
  groupTitle,
  isGroupActive,
  telegramBotCompanyKeys,
  useCanConnectTelegramGroup,
  useDriverTelegramGroupsQuery,
  type WatchedGroup,
} from "@/entities/telegram-bot";
import type { GroupRead } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";
import { InfoGridCard, type InfoGridItem } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconSend01 } from "@/shared/ui/icons";

import { withLoadingValues } from "./info-card-loading";

/** One group's row value: its title, plus Disconnect when the viewer may. */
function GroupValue({
  group,
  canDisconnect,
  onDisconnect,
}: {
  group: GroupRead;
  canDisconnect: boolean;
  onDisconnect: () => void;
}) {
  return (
    <span className="flex items-center gap-2">
      <span className="truncate">{groupTitle(group)}</span>
      {!isGroupActive(group) ? (
        <span className="shrink-0 text-xs font-medium text-accent-orange">Removed</span>
      ) : canDisconnect ? (
        <button
          type="button"
          onClick={onDisconnect}
          className="shrink-0 text-xs font-medium text-label-tertiary underline underline-offset-2 hover:text-label-secondary"
        >
          Disconnect
        </button>
      ) : null}
    </span>
  );
}

/**
 * "Telegram" — the dispatch group(s) connected for this driver (usually one),
 * with Connect / Disconnect. Sits beside Compliance record / Contact in the
 * Main tab's card row.
 */
export function DriverTelegramCard({ driverUuid }: { driverUuid: string }) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const groups = useDriverTelegramGroupsQuery(driverUuid);
  const canConnect = useCanConnectTelegramGroup(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const [disconnecting, setDisconnecting] = useState<WatchedGroup | null>(null);

  const refetchDriverGroups = () =>
    queryClient.invalidateQueries({
      queryKey: telegramBotCompanyKeys.driverGroups(scopeKey, driverUuid),
    });

  const rows = groups.data ?? [];
  const items: InfoGridItem[] =
    rows.length > 0
      ? rows.map((group, index) => ({
          label: rows.length > 1 ? `Dispatch group ${index + 1}` : "Dispatch group",
          value: (
            <GroupValue
              group={group}
              canDisconnect={canConnect}
              onDisconnect={() => setDisconnecting(group)}
            />
          ),
          span: "full",
        }))
      : [{ label: "Dispatch group", value: "Not connected", span: "full" }];

  return (
    <InfoGridCard
      icon={IconSend01}
      title="Telegram"
      items={withLoadingValues(items, groups.isPending)}
      columns={1}
      headerAction={
        canConnect ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 px-3"
            onClick={() => setConnectOpen(true)}
          >
            Connect
          </Button>
        ) : null
      }
    >
      {canConnect ? (
        <ConnectTelegramGroupDialog
          open={connectOpen}
          onOpenChange={setConnectOpen}
          purposes={[null]}
          groups={rows}
          poll={() => groups.refetch()}
          driverUuid={driverUuid}
        />
      ) : null}
      <DisconnectTelegramGroupDialog
        group={disconnecting}
        onClose={() => setDisconnecting(null)}
        onChanged={() => {
          void refetchDriverGroups();
        }}
      />
    </InfoGridCard>
  );
}
